/**
 * biome-ignore-all lint/correctness/noUnusedFunctionParameters: The parameters of the constructor are provided by Zigbee2MQTT, even if some are not used.
 * biome-ignore-all lint/correctness/noUnresolvedImports: Imports from packages handled in TS and esbuild config.
 * biome-ignore-all lint/correctness/noUndeclaredDependencies: Imports from packages handled in TS and esbuild config.
 */

/// <reference types='../packages/zigbee2mqtt/lib/types/types.d.ts' />

import type Logger from 'zigbee2mqtt/util/logger';
import type * as Settings from 'zigbee2mqtt/util/settings';
import utils from 'zigbee2mqtt/util/utils';
import { startApiServer, stopApiServer } from './api-server';
import { initComponents } from './component';
import type { Component } from './component.common';
import { setXikibotInstance } from './global';
import { closeDb, initDb } from './storage';
import { clearTriggers, runTriggers } from './trigger';

export class XikibotExtension {
  protected readonly zigbee: Zigbee;
  protected readonly state: State;
  protected readonly eventBus: EventBus;
  public readonly logger: typeof Logger;

  private readonly mqttBaseTopic: string;
  private readonly listenComponentChanges: Map<string, Component>;
  private started: boolean;

  public constructor(
    zigbee: Zigbee,
    mqtt: Mqtt,
    state: State,
    publishEntityState: PublishEntityState,
    eventBus: EventBus,
    enableDisableExtension: (enable: boolean, name: string) => Promise<void>,
    restartCallback: () => Promise<void>,
    addExtension: (extension: Extension) => Promise<void>,
    settings: typeof Settings,
    logger: typeof Logger,
  ) {
    setXikibotInstance(this);
    this.zigbee = zigbee;
    this.state = state;
    this.eventBus = eventBus;
    this.logger = logger;
    this.mqttBaseTopic = settings.get().mqtt.base_topic;
    this.listenComponentChanges = new Map(initComponents()
      .filter(component => component.onChange)
      .map(component => [component.name, component]));
    this.started = false;
  }

  public async start(): Promise<void> {
    if (this.started) {
      // Since version 2.2.1 the extension is started twice when booting Zigbee2MQTT. Ignore the second attempt.
      this.logger.debug('XIKIBOT already started');
      return;
    }
    this.logger.info('Start XIKIBOT');
    await initDb();
    startApiServer();
    this.started = true;

    this.eventBus.onMQTTMessagePublished(this, (data: eventdata.MQTTMessagePublished) => {
      const componentName = data.topic.replace(this.mqttBaseTopic + '/', '');
      const component = this.listenComponentChanges.get(componentName);
      if (component) {
        component.onChange!(new component.stateParser(data.payload));
      }
      runTriggers();
    });
  }

  public async stop(): Promise<void> {
    clearTriggers();
    await stopApiServer();
    await closeDb();
    this.eventBus.removeListeners(this);
    this.started = false;
    this.logger.info('Stop XIKIBOT');
  }

  public emitMessage(payload: KeyValue, ...topicParts: string[]): void {
    this.eventBus.emitMQTTMessage({
      topic: [this.mqttBaseTopic, ...topicParts].join('/'),
      message: JSON.stringify(payload),
    });
  }

  public getState(name: string): KeyValue | null {
    const device = this.getDevice(name);
    return device ? this.state.get(device) : null;
  }

  public getDevice(name: string): Device | null {
    for (const device of this.zigbee.devicesIterator(utils.deviceNotCoordinator)) {
      if (device.name === name) {
        return device;
      }
    }
    return null;
  }
}
