import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { SwitchExclusive2ChannelComponent } from '../src/component.common';
import { FAN_TOILET_CHANNEL_LEVEL, FULL_SPEED, LOW_SPEED, xikibotInstance } from '../src/global';
import { getTriggers, runTriggers } from '../src/trigger';
import { MINUTES_5, MINUTES_10, MINUTES_15, MINUTES_20, MINUTES_40, SECONDS_2 } from './common/test-util';
import { DEFAULT_AUTO_SET_EMITTED_STATE_DELAY_MS } from './common/xikibot.mock';

const pollOptions = { interval: DEFAULT_AUTO_SET_EMITTED_STATE_DELAY_MS, timeout: SECONDS_2 };

describe('2-Channels Exclusive Switch Component', () => {

    let switchA: SwitchExclusive2ChannelComponent;
    let switchAOffSpy: Mock<SwitchExclusive2ChannelComponent['switchOff']>;

    beforeEach(() => {
        switchA = new SwitchExclusive2ChannelComponent({ name: 'Light A', channelLevel: FAN_TOILET_CHANNEL_LEVEL });
        switchAOffSpy = vi.spyOn(switchA, 'switchOff');

        vi.spyOn(xikibotInstance!, 'emitMessage');
        vi.useFakeTimers();
    });

    it('Delayed switch off', () => {
        switchA.switchOn(FULL_SPEED, 'light');
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('Delayed switch off canceled on switch on', () => {
        switchA.switchOn(FULL_SPEED, 'light');
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        switchA.switchOn(FULL_SPEED, 'light'); // Clears the active trigger to switch off
        expect(getTriggers().length).toBe(0);

        vi.advanceTimersByTime(MINUTES_40);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(0);

        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn(FULL_SPEED, 'light'); // Clears the active trigger to switch off
        expect(getTriggers().length).toBe(0);
        vi.advanceTimersByTime(MINUTES_10);
        switchA.delayedSwitchOff('light', { minutes: 30 }); // Restore the trigger to switch off
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('Delayed switch off canceled on switch off', () => {
        switchA.switchOn(FULL_SPEED, 'light');
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        switchA.switchOff(); // Clears the active trigger to switch off
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);

        vi.advanceTimersByTime(MINUTES_40);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce(); // No second attempt to switch off
        expect(getTriggers().length).toBe(0);
    });

    it('Two overlapped delayed switch off', () => {
        switchA.switchOn(FULL_SPEED, 'light');
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn(FULL_SPEED, 'light');
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 10 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce(); // Second delayed switch off replaces the first one with the same actionId
        expect(getTriggers().length).toBe(0);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce(); // No second attempt to switch off
        expect(getTriggers().length).toBe(0);

        switchAOffSpy.mockClear();

        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn(FULL_SPEED, 'light');
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        // Reschedule the delayedSwitchOff without switchOn
        vi.advanceTimersByTime(MINUTES_10);
        switchA.delayedSwitchOff('light', { minutes: 10 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce(); // Second delayed switch off replaces the first one with the same actionId
        expect(getTriggers().length).toBe(0);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce(); // No second attempt to switch off
        expect(getTriggers().length).toBe(0);
    });

    it('Scheduled on time', () => {
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('Scheduled on time ignored after switch on', async () => {
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 30 });
        expect(getTriggers().length).toBe(1);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(LOW_SPEED);

        vi.advanceTimersByTime(MINUTES_15);
        switchA.switchOn(FULL_SPEED, 'light'); // The trigger of the button remains
        expect(getTriggers().length).toBe(1);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);

        vi.advanceTimersByTime(MINUTES_40);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled(); // The trigger of the button has been ignored
        expect(getTriggers().length).toBe(0);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);
    });

    it('Scheduled on time canceled on switch off', () => {
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        switchA.switchOff(); // Clears the active trigger to switch off
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);

        vi.advanceTimersByTime(MINUTES_40);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce(); // No second attempt to switch off
        expect(getTriggers().length).toBe(0);
    });

    it('Two consecutive scheduled on time', () => {
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled(); // Second scheduled switch off replaces the first one with the same actionId
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('Two overlapped scheduled on time', () => {
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 10 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce(); // Second scheduled switch off replaces the first one with the same actionId
        expect(getTriggers().length).toBe(0);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce(); // No second attempt to switch off
        expect(getTriggers().length).toBe(0);
    });

    it('Delayed switch off and scheduled on time', async () => {
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 30 });
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(LOW_SPEED);
        vi.advanceTimersByTime(MINUTES_15);
        switchA.switchOn(FULL_SPEED, 'light')
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        expect(getTriggers().length).toBe(2);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('Delayed switch off and scheduled on time (2)', async () => {
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 30 });
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(LOW_SPEED);
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn(FULL_SPEED, 'light')
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 10 });
        expect(getTriggers().length).toBe(2);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(LOW_SPEED);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('Delayed switch off and scheduled on time (3)', async () => {
        switchA.switchOn(FULL_SPEED, 'light')
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);
        vi.advanceTimersByTime(MINUTES_20);
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 30 });
        expect(getTriggers().length).toBe(2);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(LOW_SPEED);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('Delayed switch off and scheduled on time (4)', async () => {
        switchA.switchOn(FULL_SPEED, 'light')
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 10 });
        expect(getTriggers().length).toBe(2);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('3 actions', async () => {
        switchA.switchOn(LOW_SPEED, 'button', { minutes: 25 });
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(LOW_SPEED);
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn(FULL_SPEED, 'light')
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn(LOW_SPEED, 'daily', { minutes: 35 });
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 20 });
        expect(getTriggers().length).toBe(3);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(2);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);

        vi.advanceTimersByTime(MINUTES_10);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(LOW_SPEED);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('Change speed', async () => {
        switchA.switchOn(FULL_SPEED, 'light');
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 40 });
        expect(getTriggers().length).toBe(1);
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(FULL_SPEED);

        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn(LOW_SPEED, 'light');
        await expect.poll(() => switchA.switchedOnLevel(), pollOptions).toBe(LOW_SPEED);
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 10 });

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

});