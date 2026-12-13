import debounce from 'debounce';
import {
  ButtonComponent,
  type ButtonState,
  Component,
  ShutterComponent,
  SocketComponent,
  type SocketState,
  SwitchComponent,
  SwitchExclusive2ChannelComponent,
  type SwitchState,
  TemperatureHumiditySensorComponent,
} from './component.common';
import {
  FAN_TOILET_CHANNEL_LEVEL,
  FULL_SPEED,
  LOW_SPEED,
  ON_CHANGE_NORMAL_DEBOUNCE_TIME,
  ON_CHANGE_QUICK_DEBOUNCE_TIME,
  QUIET_SINCE,
  QUIET_UNTIL,
  SEMI_QUIET_SINCE,
  SEMI_QUIET_UNTIL,
} from './global';
import { storeFanState, storeTemperatureHumidity } from './storage';
import { addDelayedTrigger, addScheduledTrigger } from './trigger';

export function initComponents(): Component[] {
  Component.ALL_COMPONENTS.length = 0;

  const fanToiletDownstairs = new SwitchExclusive2ChannelComponent(
    { name: 'Ventilador aseo y garaje', location: ['Aseo', 'Garaje'], persistentId: 101, channelLevel: FAN_TOILET_CHANNEL_LEVEL });
  const lightToiletDownstairs = new SwitchComponent(
    { name: 'Luz aseo', location: 'Aseo' });
  const buttonFanToiletDownstairs = new ButtonComponent(
    { name: 'Botón ventilador aseo', location: 'Aseo' });
  const buttonFanToiletDownstairs2 = new ButtonComponent(
    { name: 'Botón ventilador garaje', location: 'Garaje' });
  const fanBathroomUpstairs = new SwitchComponent(
    { name: 'Ventilador baño arriba', location: 'Baño arriba', persistentId: 102 });
  const lightBathroomUpstairs = new SwitchComponent(
    { name: 'Luz baño arriba', location: 'Baño arriba' });
  const buttonFanBathroomUpstairs = new ButtonComponent(
    { name: 'Botón ventilador baño arriba', location: 'Baño arriba' });
  const shutterRedBedroom = new ShutterComponent(
    { name: 'Persiana habitación roja', location: 'Habitación 🔴' });
  const shutterGarage = new ShutterComponent(
    { name: 'Persiana garaje', location: 'Garaje' });
  const sensorTemperatureGarage = new TemperatureHumiditySensorComponent(
    { name: 'Sensor temperatura garaje', location: 'Garaje', persistentId: 103 });
  const sensorTemperaturePenthouse = new TemperatureHumiditySensorComponent(
    { name: 'Sensor temperatura ático', location: 'Ático', persistentId: 104 });
  const sensorTemperatureOutside = new TemperatureHumiditySensorComponent(
    { name: 'Sensor temperatura exterior', location: 'Exterior', persistentId: 105 });
  const sensorTemperatureBathroomUpstairs = new TemperatureHumiditySensorComponent(
    { name: 'Sensor temperatura baño arriba', location: 'Baño arriba', persistentId: 106 });
  const sensorTemperatureLivingRoom = new TemperatureHumiditySensorComponent(
    { name: 'Sensor temperatura salón', location: 'Salón', persistentId: 108 });
  const sensorTemperatureGreenRoom = new TemperatureHumiditySensorComponent(
    { name: 'Sensor temperatura habitación verde', location: 'Habitación 🟢', persistentId: 109 });
  const socket1 = new SocketComponent(
    { name: 'Enchufe 1' });
  const socket4 = new SocketComponent(
    { name: 'Enchufe 4' });

  lightToiletDownstairs.onChange = debounce((state: SwitchState) => {
    if (state.on && !isQuietTime()) {
      fanToiletDownstairs.switchOn(isSemiQuietTime() ? LOW_SPEED : FULL_SPEED, 'light');
    }
    else if (state.off) {
      fanToiletDownstairs.delayedSwitchOff('light', { minutes: isSemiQuietTime() ? 30 : 20 });
    }
  }, ON_CHANGE_NORMAL_DEBOUNCE_TIME);

  buttonFanToiletDownstairs.onChange = (state: ButtonState) => {
    if (state.doublePress) {
      fanToiletDownstairs.switchOn(FULL_SPEED, 'button', { minutes: 30 });
    }
    else if (state.singlePress) {
      fanToiletDownstairs.switchOn(isSemiQuietTime() ? LOW_SPEED : FULL_SPEED, 'button', { minutes: isSemiQuietTime() ? 45 : 30 });
    }
    else if (state.longPress) {
      fanToiletDownstairs.switchOff();
    }
  };
  buttonFanToiletDownstairs2.onChange = buttonFanToiletDownstairs.onChange;

  fanToiletDownstairs.onChange = debounce(() => {
    storeFanState(fanToiletDownstairs);
  }, ON_CHANGE_NORMAL_DEBOUNCE_TIME);

  addScheduledTrigger(
    'fanToiletDownstairs [daily]',
    () => fanToiletDownstairs.switchOn(LOW_SPEED, 'daily', { hours: 4 }),
    { scheduled: 'atFixedTime', hour: 11, minute: 0 });

  lightBathroomUpstairs.onChange = debounce((state: SwitchState) => {
    if (state.on && !isQuietTime()) {
      fanBathroomUpstairs.switchOn('light');
    }
    else if (state.off) {
      fanBathroomUpstairs.delayedSwitchOff('light', { minutes: 5 });
    }
  }, ON_CHANGE_NORMAL_DEBOUNCE_TIME);

  buttonFanBathroomUpstairs.onChange = (state: ButtonState) => {
    if (state.singlePress) {
      fanBathroomUpstairs.switchOn('button', { minutes: 30 });
    }
    else if (state.longPress) {
      fanBathroomUpstairs.switchOff();
    }
  };

  fanBathroomUpstairs.onChange = debounce(() => {
    storeFanState(fanBathroomUpstairs);
  }, ON_CHANGE_NORMAL_DEBOUNCE_TIME);

  socket1.onChange = debounce((state: SocketState) => {
    if (state.on && !socket4.isSwitchedOn()) {
      socket4.switchOn('default');
    }
    else if (state.off && !socket4.isSwitchedOff()) {
      socket4.switchOff();
    }
  }, ON_CHANGE_QUICK_DEBOUNCE_TIME);

  socket4.onChange = debounce((state: SocketState) => {
    if (state.on && !socket1.isSwitchedOn()) {
      socket1.switchOn('default');
    }
    else if (state.off && !socket1.isSwitchedOff()) {
      socket1.switchOff();
    }
  }, ON_CHANGE_QUICK_DEBOUNCE_TIME);

  addScheduledTrigger(
    'socket1 [off]',
    () => socket1.switchOff(),
    { scheduled: 'atFixedTime', hour: 23, minute: 0 });

  addScheduledTrigger(
    'shutterRedBedroom [sunset]',
    () => shutterRedBedroom.close(),
    { scheduled: 'afterSunset', minutes: 30 });

  addScheduledTrigger(
    'shutterRedBedroom [sunrise]',
    () => shutterRedBedroom.open(),
    { scheduled: 'beforeSunrise', minutes: 30 });

  addScheduledTrigger(
    'shutterGarage [sunset]',
    () => shutterGarage.close(),
    { scheduled: 'afterSunset', minutes: 30 });

  addScheduledTrigger(
    'shutterGarage [sunrise]',
    () => shutterGarage.open(),
    { scheduled: 'beforeSunrise', minutes: 30 });

  addScheduledTrigger(
    'storeTemperatureHumidity',
    async () => {
      await storeTemperatureHumidity(
        sensorTemperatureGarage,
        sensorTemperaturePenthouse,
        sensorTemperatureOutside,
        sensorTemperatureBathroomUpstairs,
        sensorTemperatureGreenRoom,
        sensorTemperatureLivingRoom,
      );
      await storeFanState(fanToiletDownstairs, fanBathroomUpstairs);
    },
    {
      scheduled: 'every',
      hours: 3,
    },
  );

  addDelayedTrigger(
    'storeFanState [initial]',
    () => storeFanState(fanToiletDownstairs, fanBathroomUpstairs),
    {
      seconds: 5,
    });

  return Component.ALL_COMPONENTS;
}

function isSemiQuietTime(): boolean {
  const now = new Date();
  return (now.getHours() > SEMI_QUIET_SINCE.hour || (now.getHours() === SEMI_QUIET_SINCE.hour && now.getMinutes() >= SEMI_QUIET_SINCE.minute))
    || (now.getHours() < SEMI_QUIET_UNTIL.hour || (now.getHours() === SEMI_QUIET_UNTIL.hour && now.getMinutes() <= SEMI_QUIET_UNTIL.minute));
}

function isQuietTime(): boolean {
  const now = new Date();
  return (now.getHours() > QUIET_SINCE.hour || (now.getHours() === QUIET_SINCE.hour && now.getMinutes() >= QUIET_SINCE.minute))
    || (now.getHours() < QUIET_UNTIL.hour || (now.getHours() === QUIET_UNTIL.hour && now.getMinutes() <= QUIET_UNTIL.minute));
}
