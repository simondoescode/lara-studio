import { useCallback, useEffect, useRef, useState } from 'react';
import { entryQuery, planEntry, planVisit, readEntry } from './navigation.mjs';
import { route } from './workspace';

/**
 * Keeps browser history in step with the editor, and the editor in step with Back and Forward.
 * now is {place,screen} or null while loading. busy says an operation must not be interrupted.
 */
export function useNavigation({ now, available, busy, onVisit }) {
    const latest = useRef();
    latest.current = { now, available, busy, onVisit };
    const entry = useRef(readEntry(history.state));
    const settle = useRef(true);
    // Set while history.go() is on its way; its popstate is ours and not the person's.
    const returning = useRef(false);
    const move = useRef(0);
    const moving = useRef(false);
    const [, finished] = useState(0);

    const sync = useCallback(() => {
        const { now } = latest.current;
        if (!now || moving.current || returning.current) return;
        const plan = planEntry(entry.current, now, settle.current);
        if (plan?.go) {
            returning.current = true;
            history.go(plan.go);
            return;
        }
        settle.current = false;
        if (!plan) return;
        entry.current = plan.push ?? plan.replace;
        history[plan.push ? 'pushState' : 'replaceState']({ studio: entry.current }, '', route(entryQuery(entry.current)));
    }, []);

    /** Groups the steps of opening a file, so the views in between are not recorded. */
    const begin = useCallback(() => { moving.current = true; return ++move.current; }, []);
    const end = useCallback(token => {
        if (token !== move.current) return false;
        moving.current = false;
        finished(count => count + 1);
        return true;
    }, []);

    useEffect(sync);
    useEffect(() => {
        async function visit(event) {
            const from = entry.current;
            const to = readEntry(event.state);
            if (!to) return;
            entry.current = to;
            if (returning.current) {
                returning.current = false;
                sync();
                return;
            }
            const { now, available, busy, onVisit } = latest.current;
            if (!now) return;
            if (busy && from && from.index !== to.index) {
                returning.current = true;
                history.go(from.index - to.index);
                return;
            }
            const plan = planVisit(from, to, available);
            if (plan.go) {
                returning.current = Boolean(plan.returning);
                history.go(plan.go);
                return;
            }
            settle.current = true;
            if (plan.stay) { sync(); return; }
            const token = begin();
            try { await onVisit(to, () => token === move.current); } finally { end(token); }
        }
        window.addEventListener('popstate', visit);
        return () => window.removeEventListener('popstate', visit);
    }, []);
    return { begin, end };
}

/** Tells the editor that a dialog is working, so Back waits instead of interrupting it. */
export function useBusy(onBusy, busy) {
    useEffect(() => {
        onBusy?.(busy);
        return () => onBusy?.(false);
    }, [busy]);
}
