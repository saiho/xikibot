import { describe, expect, it, vi } from 'vitest';
import { addScheduledTrigger, clearTrigger, clearTriggers, getTriggers, runTriggers } from '../src/trigger';
import { equalDateTimeIgnoringMs, sortedBy } from './common/test-util';

describe('Triggers', () => {

    it('Sunrise / sunset calculation', () => {
        const executedTriggers = [0, 0, 0, 0, 0, 0];

        vi.useFakeTimers();
        vi.setSystemTime('2026-12-16T05:00:00Z');

        addScheduledTrigger(
            'trigger 1',
            () => { executedTriggers[0]++; },
            { scheduled: 'beforeSunrise', minutes: 30 });
        addScheduledTrigger(
            'trigger 2',
            () => { executedTriggers[1]++; },
            { scheduled: 'afterSunrise', hours: 1 });
        addScheduledTrigger(
            'trigger 3',
            () => { executedTriggers[2]++; },
            { scheduled: 'atSunrise' });
        addScheduledTrigger(
            'trigger 4',
            () => { executedTriggers[3]++; },
            { scheduled: 'beforeSunset', seconds: 1 });
        addScheduledTrigger(
            'trigger 5',
            () => { executedTriggers[4]++; },
            { scheduled: 'afterSunset', hours: 2, minutes: 15, seconds: 50 });
        addScheduledTrigger(
            'trigger 6',
            () => { executedTriggers[5]++; },
            { scheduled: 'atSunset' });

        let expectedDate1 = '2026-12-16T07:12:43Z';
        let expectedDate2 = '2026-12-16T08:42:43Z';
        let expectedDate3 = '2026-12-16T07:42:43Z';
        let expectedDate4 = '2026-12-16T15:38:25Z';
        let expectedDate5 = '2026-12-16T17:54:16Z';
        let expectedDate6 = '2026-12-16T15:38:26Z';

        const expectedTriggers = [{
            id: 'trigger 1',
            schedule: { scheduled: 'beforeSunrise', minutes: 30 },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate1)),
            callback: expect.any(Function)
        },
        {
            id: 'trigger 2',
            schedule: { scheduled: 'afterSunrise', hours: 1 },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate2)),
            callback: expect.any(Function)
        },
        {
            id: 'trigger 3',
            schedule: { scheduled: 'atSunrise' },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate3)),
            callback: expect.any(Function)
        },
        {
            id: 'trigger 4',
            schedule: { scheduled: 'beforeSunset', seconds: 1 },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate4)),
            callback: expect.any(Function)
        },
        {
            id: 'trigger 5',
            schedule: { scheduled: 'afterSunset', hours: 2, minutes: 15, seconds: 50 },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate5)),
            callback: expect.any(Function)
        },
        {
            id: 'trigger 6',
            schedule: { scheduled: 'atSunset' },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate6)),
            callback: expect.any(Function)
        }];

        expect(getTriggers()).toEqual(expectedTriggers);

        vi.setSystemTime('2026-12-16T07:12:42Z');
        runTriggers();
        expect(getTriggers()).toEqual(expectedTriggers); // No change
        expect(executedTriggers).toEqual([0, 0, 0, 0, 0, 0]);

        vi.setSystemTime('2026-12-16T07:12:44Z');
        runTriggers();
        expectedDate1 = '2026-12-17T07:13:28Z';
        expect(getTriggers()).toEqual(expectedTriggers);
        expect(executedTriggers).toEqual([1, 0, 0, 0, 0, 0]);

        vi.setSystemTime('2026-12-16T09:00:00Z');
        runTriggers();
        expectedDate2 = '2026-12-17T08:43:28Z';
        expectedDate3 = '2026-12-17T07:43:28Z';
        expect(getTriggers()).toEqual(expectedTriggers);
        expect(executedTriggers).toEqual([1, 1, 1, 0, 0, 0]);

        vi.setSystemTime('2026-12-16T15:38:27Z');
        runTriggers();
        expectedDate4 = '2026-12-17T15:38:40Z';
        expectedDate6 = '2026-12-17T15:38:41Z';
        expect(getTriggers()).toEqual(expectedTriggers);
        expect(executedTriggers).toEqual([1, 1, 1, 1, 0, 1]);

        vi.setSystemTime('2026-12-16T18:00:00Z');
        runTriggers();
        expectedDate5 = '2026-12-17T17:54:31Z';
        expect(getTriggers()).toEqual(expectedTriggers);
        expect(executedTriggers).toEqual([1, 1, 1, 1, 1, 1]);

    });

    it('Schedule every', () => {

        const executedTriggers = [0, 0, 0];

        vi.useFakeTimers();
        vi.setSystemTime('2026-12-16T11:12:13');

        addScheduledTrigger(
            'trigger 1',
            () => { executedTriggers[0]++; },
            { scheduled: 'every', minutes: 15 });
        addScheduledTrigger(
            'trigger 2',
            () => { executedTriggers[1]++; },
            { scheduled: 'every', hours: 1, minutes: 20, seconds: 10 });
        addScheduledTrigger(
            'trigger 3',
            () => { executedTriggers[2]++; },
            { scheduled: 'every', hours: 2 });

        let expectedDate1 = '2026-12-16T11:27:13';
        let expectedDate2 = '2026-12-16T12:32:23';
        let expectedDate3 = '2026-12-16T13:12:13';

        const expectedTriggers = [{
            id: 'trigger 1',
            schedule: { scheduled: 'every', minutes: 15 },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate1)),
            callback: expect.any(Function)
        },
        {
            id: 'trigger 2',
            schedule: { scheduled: 'every', hours: 1, minutes: 20, seconds: 10 },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate2)),
            callback: expect.any(Function)
        },
        {
            id: 'trigger 3',
            schedule: { scheduled: 'every', hours: 2 },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate3)),
            callback: expect.any(Function)
        }];

        expect(getTriggers()).toEqual(expectedTriggers);

        vi.setSystemTime('2026-12-16T11:27:12');
        runTriggers();
        expect(getTriggers()).toEqual(expectedTriggers); // No change
        expect(executedTriggers).toEqual([0, 0, 0]);

        vi.setSystemTime('2026-12-16T11:27:14');
        runTriggers();
        expectedDate1 = '2026-12-16T11:42:14';
        expect(getTriggers()).toEqual(expectedTriggers);
        expect(executedTriggers).toEqual([1, 0, 0]);

        vi.setSystemTime('2026-12-16T12:32:24');
        runTriggers();
        expectedDate1 = '2026-12-16T12:47:24';
        expectedDate2 = '2026-12-16T13:52:34';
        expect(getTriggers()).toEqual(expectedTriggers);
        expect(executedTriggers).toEqual([2, 1, 0]);

        vi.setSystemTime('2026-12-16T13:12:14');
        runTriggers();
        expectedDate1 = '2026-12-16T13:27:14';
        expectedDate3 = '2026-12-16T15:12:14';
        expect(getTriggers()).toEqual(expectedTriggers);
        expect(executedTriggers).toEqual([3, 1, 1]);

        vi.setSystemTime('2026-12-16T13:27:15');
        addScheduledTrigger(
            'trigger 1',
            () => { executedTriggers[0]++; },
            { scheduled: 'every', minutes: 25 }); // Change periodicity
        expectedTriggers[0].schedule.minutes = 25;
        expectedDate1 = '2026-12-16T13:52:15';
        expect(sortedBy(getTriggers(), 'id')).toEqual(sortedBy(expectedTriggers, 'id'));
        expect(executedTriggers).toEqual([3, 1, 1]);

        vi.setSystemTime('2026-12-16T13:52:16');
        runTriggers();
        expectedDate1 = '2026-12-16T14:17:16';
        expect(sortedBy(getTriggers(), 'id')).toEqual(sortedBy(expectedTriggers, 'id'));
        expect(executedTriggers).toEqual([4, 1, 1]);
    });

    it('Schedule at fixed time', () => {
        const executedTriggers = [0, 0];

        vi.useFakeTimers();
        vi.setSystemTime('2026-12-16T11:12:13');

        addScheduledTrigger(
            'trigger 1',
            () => { executedTriggers[0]++; },
            { scheduled: 'atFixedTime', hour: 9 });
        addScheduledTrigger(
            'trigger 2',
            () => { executedTriggers[1]++; },
            { scheduled: 'atFixedTime', hour: 18, minute: 20, second: 55 });

        let expectedDate1 = '2026-12-17T09:00:00';
        let expectedDate2 = '2026-12-16T18:20:55';

        const expectedTriggers = [{
            id: 'trigger 1',
            schedule: { scheduled: 'atFixedTime', hour: 9 },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate1)),
            callback: expect.any(Function)
        },
        {
            id: 'trigger 2',
            schedule: { scheduled: 'atFixedTime', hour: 18, minute: 20, second: 55 },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate2)),
            callback: expect.any(Function)
        }];

        expect(getTriggers()).toEqual(expectedTriggers);

        vi.setSystemTime('2026-12-16T18:20:54');
        runTriggers();
        expect(getTriggers()).toEqual(expectedTriggers); // No change
        expect(executedTriggers).toEqual([0, 0]);

        vi.setSystemTime('2026-12-16T18:20:56');
        runTriggers();
        expectedDate2 = '2026-12-17T18:20:55';
        expect(getTriggers()).toEqual(expectedTriggers);
        expect(executedTriggers).toEqual([0, 1]);

        vi.setSystemTime('2026-12-17T09:00:01');
        runTriggers();
        expectedDate1 = '2026-12-18T09:00:00';
        expect(getTriggers()).toEqual(expectedTriggers);
        expect(executedTriggers).toEqual([1, 1]);
    });

    it('Clear triggers', () => {
        const executedTriggers = [0, 0];
        vi.useFakeTimers();
        vi.setSystemTime('2026-12-17T21:09:14');

        addScheduledTrigger(
            'trigger 1',
            () => { executedTriggers[0]++; },
            { scheduled: 'atFixedTime', hour: 14, minute: 30 });
        addScheduledTrigger(
            'trigger 2',
            () => { executedTriggers[1]++; },
            { scheduled: 'every', hours: 48 });

        let expectedDate1 = '2026-12-18T14:30:00';
        let expectedDate2 = '2026-12-19T21:09:14';

        const expectedTriggers = [{
            id: 'trigger 1',
            schedule: { scheduled: 'atFixedTime', hour: 14, minute: 30 },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate1)),
            callback: expect.any(Function)
        },
        {
            id: 'trigger 2',
            schedule: { scheduled: 'every', hours: 48 },
            when: expect.toSatisfy((value: Date) => equalDateTimeIgnoringMs(value, expectedDate2)),
            callback: expect.any(Function)
        }];

        expect(getTriggers()).toEqual(expectedTriggers);

        vi.setSystemTime('2026-12-18T14:32:00');
        runTriggers();

        expectedDate1 = '2026-12-19T14:30:00';
        expect(getTriggers()).toEqual(expectedTriggers);
        expect(executedTriggers).toEqual([1, 0]);

        vi.setSystemTime('2026-12-18T14:32:12');
        clearTrigger('trigger 1');
        expectedTriggers.splice(0, 1);

        expect(getTriggers()).toEqual(expectedTriggers);

        vi.setSystemTime('2026-12-19T21:09:15');
        runTriggers();

        expectedDate2 = '2026-12-21T21:09:15';
        expect(getTriggers()).toEqual(expectedTriggers);
        expect(executedTriggers).toEqual([1, 1]);

        clearTriggers();
        expect(getTriggers()).toEqual([]);
    });
});
