import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { SwitchComponent } from '../src/component.common';
import { getTriggers, runTriggers } from '../src/trigger';
import { MINUTES_5, MINUTES_10, MINUTES_15, MINUTES_20, MINUTES_40 } from './common/test-util';

describe('Switch Component', () => {

    let switchA: SwitchComponent;
    let switchAOffSpy: Mock<SwitchComponent['switchOff']>;

    beforeEach(() => {
        switchA = new SwitchComponent({ name: 'Light A' });
        switchAOffSpy = vi.spyOn(switchA, 'switchOff');

        vi.useFakeTimers();
    });

    it('Delayed switch off', () => {
        switchA.switchOn('light');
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
        switchA.switchOn('light');
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        switchA.switchOn('light'); // Clears the active trigger to switch off
        expect(getTriggers().length).toBe(0);

        vi.advanceTimersByTime(MINUTES_40);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(0);

        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn('light'); // Clears the active trigger to switch off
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
        switchA.switchOn('light');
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
        switchA.switchOn('light');
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn('light');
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
        switchA.switchOn('light');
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
        switchA.switchOn('button', { minutes: 30 });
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

    it('Scheduled on time ignored after switch on', () => {
        switchA.switchOn('button', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        switchA.switchOn('light'); // The trigger of the button remains
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_40);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled(); // The trigger of the button has been ignored
        expect(getTriggers().length).toBe(0);
    });

    it('Scheduled on time canceled on switch off', () => {
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn('button', { minutes: 30 });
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
        switchA.switchOn('button', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        switchA.switchOn('button', { minutes: 30 });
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
        switchA.switchOn('button', { minutes: 30 });
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn('button', { minutes: 10 });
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

    it('Delayed switch off and scheduled on time', () => {
        switchA.switchOn('button', { minutes: 30 });
        vi.advanceTimersByTime(MINUTES_15);
        switchA.switchOn('light')
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        expect(getTriggers().length).toBe(2);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('Delayed switch off and scheduled on time (2)', () => {
        switchA.switchOn('button', { minutes: 30 });
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn('light')
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 10 });
        expect(getTriggers().length).toBe(2);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('Delayed switch off and scheduled on time (3)', () => {
        switchA.switchOn('light')
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        vi.advanceTimersByTime(MINUTES_20);
        switchA.switchOn('button', { minutes: 30 });
        expect(getTriggers().length).toBe(2);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('Delayed switch off and scheduled on time (4)', () => {
        switchA.switchOn('light')
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 30 });
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn('button', { minutes: 10 });
        expect(getTriggers().length).toBe(2);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_20);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

    it('3 actions', () => {
        switchA.switchOn('button', { minutes: 25 });
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn('light')
        vi.advanceTimersByTime(MINUTES_5);
        switchA.switchOn('daily', { minutes: 35 });
        vi.advanceTimersByTime(MINUTES_5);
        switchA.delayedSwitchOff('light', { minutes: 20 });
        expect(getTriggers().length).toBe(3);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(2);

        vi.advanceTimersByTime(MINUTES_10);
        runTriggers();
        expect(switchAOffSpy).not.toHaveBeenCalled();
        expect(getTriggers().length).toBe(1);

        vi.advanceTimersByTime(MINUTES_15);
        runTriggers();
        expect(switchAOffSpy).toHaveBeenCalledOnce();
        expect(getTriggers().length).toBe(0);
    });

});