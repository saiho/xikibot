import { CH1, CH2, type FULL_SPEED, type LOW_SPEED, xikibotInstance } from './global';
// biome-ignore lint/suspicious/noImportCycles: I can't find a nice way to avoid the cycle.
import { updateComponentHistory } from './storage';
import { addDelayedTrigger, clearTrigger, type Delay } from './trigger';
import { max } from './util';

export type StateType = SwitchState | SwitchExclusive2ChannelState | ButtonState | ShutterState | TemperatureHumiditySensorSate;

export type Channels2Type = typeof CH1 | typeof CH2;
export type Level2Type = typeof LOW_SPEED | typeof FULL_SPEED;

export interface ComponentInfo {
  /**
   * The friendly name configured in Z2M.
   */
  name: string;

  /**
   * Xikibot's internal id meant to be unique over the time and to be used when storing measures or data of the device.
   *
   * The problem of the deviceId of Z2M is that it could change if the physical device is replaced. Instead, the
   * `persistentId` is used when storing measures, keeping a reference to the real device id in the table
   * `ComponentHistory`. If the physical device is replaced at some point a new entry will be added automatically in
   * `ComponentHistory` causing no disruptions.
   */
  persistentId?: number;

  /**
   * Location, for information purposes.
   */
  location?: string | string[];
}

export enum ComponentPresence {
  Removed = 0,
  Active = 1,
  NotFound = 2,
  Disabled = 3,
}

export abstract class Component<T extends StateType = StateType> implements ComponentInfo {
  public static readonly ALL_COMPONENTS: Component[] = [];

  public readonly name: string;
  public readonly persistentId?: number;
  public readonly location?: string | string[];
  public readonly stateParser: new (payload: string | KeyValue | null) => T;

  public onChange?(state: T): void;

  private previousPresence: ComponentPresence | null = null;

  public constructor(
    info: ComponentInfo,
    stateParser: new (payload: string | KeyValue | null) => T,
  ) {
    this.name = info.name;
    this.persistentId = info.persistentId;
    this.location = info.location;
    this.stateParser = stateParser;

    Component.ALL_COMPONENTS.push(this);
  }

  public get deviceId(): string | undefined {
    return xikibotInstance!.getDevice(this.name)?.ID;
  }

  public get active(): boolean {
    return this.getPresence() === ComponentPresence.Active;
  }

  public getPresence(): ComponentPresence {
    const device = xikibotInstance!.getDevice(this.name);
    const presence = device
      ? device.options.disabled === true
        ? ComponentPresence.Disabled
        : ComponentPresence.Active
      : ComponentPresence.NotFound;

    if (this.previousPresence !== presence) {
      if (this.previousPresence != null) {
        updateComponentHistory(); // Do not await
      }
      this.previousPresence = presence;
    }

    return presence;
  }

  protected getState(): T {
    return new this.stateParser(xikibotInstance!.getState(this.name));
  }
}

export class SwitchState {
  private readonly state: string;

  public get on(): boolean {
    return this.state === 'ON';
  }

  public get off(): boolean {
    return this.state === 'OFF';
  }

  public constructor(payload: string | KeyValue | null) {
    this.state = parseIfString(payload)?.state?.toUpperCase();
  }
}

export class SwitchComponent extends Component<SwitchState> {
  private readonly ongoingActions = new Set<string /* actionId */>();

  public constructor(info: Readonly<ComponentInfo>) {
    super(info, SwitchState);
  }

  public switchOn(actionId: string, onTime?: Delay): void {
    this.ongoingActions.add(actionId);
    this.internalSwitchOn();
    if (onTime) {
      this.delayedSwitchOff(actionId, onTime);
    }
    else {
      clearTrigger(this.triggerName(actionId));
    }
  }

  public switchOff(): void {
    xikibotInstance!.emitMessage({ state: 'OFF' }, this.name, 'set');
    for (const actionId of this.ongoingActions) {
      clearTrigger(this.triggerName(actionId));
    }
  }

  public delayedSwitchOff(actionId: string, delay: Delay): void {
    addDelayedTrigger(
      this.triggerName(actionId),
      () => this.terminateAction(actionId),
      delay,
    );
  }

  public isSwitchedOn(): boolean {
    return this.getState().on;
  }

  public isSwitchedOff(): boolean {
    return this.getState().off;
  }

  private internalSwitchOn(): void {
    xikibotInstance!.emitMessage({ state: 'ON' }, this.name, 'set');
  }

  private triggerName(actionId: string): string {
    return this.name + ' / ' + actionId
  }

  private terminateAction(actionId: string): void {
    this.ongoingActions.delete(actionId);
    if (this.ongoingActions.size === 0) {
      this.switchOff();
    }
  }

}

export class SwitchExclusive2ChannelState {
  private readonly [CH1]: string;
  private readonly [CH2]: string;

  public get on(): boolean {
    return this[CH1] === 'ON' || this[CH2] === 'ON';
  }

  public get off(): boolean {
    return this[CH1] === 'OFF' && this[CH2] === 'OFF';
  }

  public isOn(channel: Channels2Type): boolean {
    return this[channel] === 'ON';
  }

  public isOff(channel: Channels2Type): boolean {
    return this[channel] === 'OFF';
  }

  public constructor(payload: string | KeyValue | null) {
    const payloadObj = parseIfString(payload);
    this[CH1] = payloadObj?.[CH1]?.toUpperCase();
    this[CH2] = payloadObj?.[CH2]?.toUpperCase();
  }
}

export class SwitchExclusive2ChannelComponent extends Component<SwitchExclusive2ChannelState> {
  private static readonly PAYLOAD_OFF = { [CH1]: 'OFF', [CH2]: 'OFF' };
  private readonly levelChannel: (Channels2Type | undefined)[] = [];
  private readonly ongoingActions = new Map<string /* actionId */, Level2Type>();

  public constructor(info: Readonly<ComponentInfo> & { channelLevel: Readonly<Record<Channels2Type, Level2Type>> }) {
    super(info, SwitchExclusive2ChannelState);
    for (const [channel, level] of Object.entries(info.channelLevel)) {
      this.levelChannel[level] = channel as Channels2Type;
    }
  }

  public switchOn(level: Level2Type, actionId: string, onTime?: Delay): void {
    this.ongoingActions.set(actionId, level);
    this.internalSwitchOn();
    if (onTime) {
      this.delayedSwitchOff(actionId, onTime);
    } else {
      clearTrigger(this.triggerName(actionId));
    }
  }

  public switchOff(): void {
    xikibotInstance!.emitMessage(SwitchExclusive2ChannelComponent.PAYLOAD_OFF, this.name, 'set');
    for (const actionId of this.ongoingActions.keys()) {
      clearTrigger(this.triggerName(actionId));
    }
  }

  public delayedSwitchOff(actionId: string, delay: Delay): void {
    addDelayedTrigger(
      this.triggerName(actionId),
      () => this.terminateAction(actionId),
      delay,
    );
  }

  public isSwitchedOn(): boolean {
    return this.getState().on;
  }

  public isSwitchedOff(): boolean {
    return this.getState().off;
  }

  public switchedOnLevel(): Level2Type | null {
    const state = this.getState();
    for (let level = this.levelChannel.length - 1; level > 0; level--) {
      const channel = this.levelChannel[level];
      if (channel && state.isOn(channel)) {
        return level as Level2Type;
      }
    }
    return null;
  }

  private internalSwitchOn(): void {
    const level = max(this.ongoingActions.values());
    if (level) {
      const channel = this.levelChannel[level];
      if (channel) {
        xikibotInstance!.emitMessage({ ...SwitchExclusive2ChannelComponent.PAYLOAD_OFF, [channel]: 'ON' }, this.name, 'set');
      }
    }
  }

  private triggerName(actionId: string): string {
    return this.name + ' / ' + actionId
  }

  private terminateAction(actionId: string): void {
    this.ongoingActions.delete(actionId);
    if (this.ongoingActions.size === 0) {
      this.switchOff();
    }
    else {
      this.internalSwitchOn();
    }
  }
}

export class ButtonState {
  private readonly action: string;

  public get singlePress(): boolean {
    return this.action === 'press_once' /* Legrand ZLGP17 (Green power) */
      || this.action === 'single';
  }

  public get doublePress(): boolean {
    return this.action === 'press_twice' /* Legrand ZLGP17 (Green power) */
      || this.action === 'double';
  }

  public get longPress(): boolean {
    return this.action === 'long' /* SONOFF SNZB-01P */
      || this.action === 'up_hold' /* Legrand ZLGP17 (Green power) */
      || this.action === 'down_hold' /* Legrand ZLGP17 (Green power) */
      || this.action === 'hold';
  }

  public constructor(payload: string | KeyValue | null) {
    this.action = parseIfString(payload)?.action?.toLowerCase();
  }
}

export class ButtonComponent extends Component<ButtonState> {
  public constructor(info: Readonly<ComponentInfo>) {
    super(info, ButtonState);
  }
}

export class ShutterState {
  private readonly state: string;
  private readonly _position: number; // Between 0 (closed) and 100 (open)

  public get open(): boolean {
    return this.state === 'OPEN';
  }

  public get closed(): boolean {
    return this.state === 'CLOSE';
  }

  public get position(): number | null {
    return Number.isNaN(this._position) ? null : this._position;
  }

  public constructor(payload: string | KeyValue | null) {
    const payloadObj = parseIfString(payload);
    this.state = payloadObj?.state?.toUpperCase();
    this._position = payloadObj?.position;
  }
}

export class ShutterComponent extends Component<ShutterState> {
  public constructor(info: Readonly<ComponentInfo>) {
    super(info, ShutterState);
  }

  public open(): void {
    xikibotInstance!.emitMessage({ state: 'OPEN' }, this.name, 'set');
  }

  public close(): void {
    xikibotInstance!.emitMessage({ state: 'CLOSE' }, this.name, 'set');
  }

  public isOpen(): boolean {
    return this.getState().open;
  }

  public isClosed(): boolean {
    return this.getState().closed;
  }
}

export class TemperatureHumiditySensorSate {
  private readonly _temperature: number | null;
  private readonly _humidity: number | null;

  public get temperature(): number | null {
    return this._temperature;
  }

  public get humidity(): number | null {
    return this._humidity;
  }

  public constructor(payload: string | KeyValue | null) {
    const payloadObj = parseIfString(payload);
    this._temperature = payloadObj?.temperature ?? null;
    this._humidity = payloadObj?.humidity ?? null;
  }
}

export class TemperatureHumiditySensorComponent extends Component<TemperatureHumiditySensorSate> {
  public constructor(info: Readonly<ComponentInfo>) {
    super(info, TemperatureHumiditySensorSate);
  }

  public getTemperatureHumidity(): TemperatureHumiditySensorSate {
    return this.getState();
  }
}

export class SocketState extends SwitchState {
}

export class SocketComponent extends SwitchComponent implements Component<SocketState> {
  public constructor(info: Readonly<ComponentInfo>) {
    super(info);
  }
}

export function checkComponents(): Record<string, { presence: ComponentPresence }> {
  return Object.fromEntries(Component.ALL_COMPONENTS.map(
    component => [component.name, { presence: component.getPresence() }]));
}

function parseIfString(payload: string | KeyValue | null): KeyValue | null {
  if (typeof payload === 'string') {
    return JSON.parse(payload);
  }
  return payload;
}
