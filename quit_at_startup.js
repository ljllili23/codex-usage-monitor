ObjC.import('AppKit');
ObjC.import('CoreGraphics');

function run([pid, path, observedAt]) {
    const app = $.NSRunningApplication.runningApplicationWithProcessIdentifier(Number(pid));
    if (app.isNil() || ObjC.unwrap(app.bundleURL?.path) !== path) {
        return 'skip';
    }

    const elapsed = (Date.now() - Number(observedAt)) / 1000;
    if (elapsed < 0 || elapsed > 8) return 'skip';
    // Key presses, mouse buttons and scrolls can mean work in the just-opened app.
    const input = [1, 2, 3, 4, 10, 11, 12, 22, 25, 26];
    if (input.some(type => $.CGEventSourceSecondsSinceLastEventType(0, type) < elapsed)) {
        return 'skip';
    }
    if (!app.active || !app.finishedLaunching) return 'wait';
    return app.terminate ? 'sent' : 'skip';
}
