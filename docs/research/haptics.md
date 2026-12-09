# Trackpad haptics for Tempo

Research note, 2026-12-09. Read-only on code; nothing here is built yet.

## Verdict

- macOS has one small public haptics API, `NSHapticFeedbackManager`. It has three fixed patterns (generic, alignment, level change), no custom waveforms and no intensity control ([NSHapticFeedbackManager.FeedbackPattern][pattern]).
- **Haptics can't be used as an alert.** Apple's docs say a Force Touch trackpad "won't provide haptic feedback if the user isn't touching the trackpad", and that the call is for "user-initiated actions" only ([perform(_:performanceTime:)][perform], [NSHapticFeedbackPerformer][performer]). So "buzz when the timer ends" can't be done with the public API.
- WKWebView has no web haptics API. WebKit never shipped `navigator.vibrate` and formally opposes it ([W3C implementation report][w3c-report]). Any haptic would go through a new `tempo` bridge message to Swift. That part is small, about 5 lines.
- Tempo is driven from the keyboard, and today it has no drags, snapping or scrubbing in its UI (checked `web/app.js` and `mac/main.swift`). So there is almost nothing for a haptic to accompany yet.
- Recommendation: don't build it now. Come back to it only if Tempo adds a pointer interaction with discrete steps, such as dragging a duration or snapping the mini timer to a corner. Then use `.alignment` at each snap, and nothing else.

## 1. The public API

**Classes and calls.** Get a performer with `NSHapticFeedbackManager.defaultPerformer` and call `perform(_:performanceTime:)` on it ([NSHapticFeedbackManager][manager], [NSHapticFeedbackPerformer][performer]). The performer depends on "the current input device, accessibility settings, and user preferences". The input device can change at any time, so Apple says to ask for the default performer each time you need it rather than keep one around ([defaultPerformer][defaultPerformer]).

```swift
NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .default)
```

**Patterns** (all from Apple's docs and the [HIG macOS table][hig]):
- `.generic`: "Use this when no other feedback patterns apply" ([generic][generic]).
- `.alignment`: for when an object the user is dragging lines up with something. The docs also list scaling to fit, landing on a preferred position, and reaching the start or end of a range ([alignment][alignment]).
- `.levelChange`: "as the user moves between discrete levels of pressure", as in `NSMultiLevelAcceleratorButton` ([levelChange][levelChange]).

That is the whole set. The HIG's custom haptics section points to Core Haptics ([HIG][hig]), but Core Haptics' framework page doesn't list native macOS among its platforms (it lists iOS, iPadOS, Mac Catalyst, tvOS and visionOS) ([Core Haptics][corehaptics]). Unverified: whether Core Haptics can drive the built-in trackpad from a Catalyst app. I found no Apple source saying it can.

**Timing.** `PerformanceTime` has three values:
- `.default`: "Currently, this is the next time the screen is updated" ([default][pt-default]).
- `.now`: plays straight away instead of waiting to sync with the screen ([now][pt-now]).
- `.drawCompleted`: plays at the next screen update ([drawCompleted][pt-draw]).

Apple wants the haptic to land with something visible: "Ideally, visual feedback, such as a highlight or appearance of an alignment guide, should accompany the feedback" ([perform][perform]).

**Alignment helper.** `NSAlignmentFeedbackFilter` filters a drag and decides whether a snap deserves a bump. It may decline, for example "the cursor is moving too fast or the distance to the aligned location is not significant enough" ([NSAlignmentFeedbackFilter][filter]). It works on AppKit events or gesture recognizers. The drag events in a WKWebView go to WebKit, so Tempo would make that decision in JS instead.

**Pressure.** `NSPressureConfiguration` sets how the trackpad responds to drag and pressure events for a view ([NSPressureConfiguration][pressureconf]). `NSEvent.stage` reports 1 for a normal click and 2 for a force click ([stage][stage]). The web page sees the same thing through WebKit's force events: `webkitmouseforcewillbegin`, `webkitmouseforcedown`, `webkitmouseforceup`, `webkitmouseforcechanged` and `event.webkitForce`. These work in "Safari, Dashboard, and WebKit-based applications" on Force Touch trackpads, macOS 10.11 and later ([Safari force touch events][safari-force]). That Safari doc is an archived page from 2017. I did not check that these events still fire in a current WKWebView.

**Hardware and the user setting.**
- "Most modern Mac laptop computers have Force Touch, as do rechargeable models of Magic Trackpad". Other trackpads have a mechanical click and no haptics ([Apple Support 102309][support-force]).
- The user switch is System Settings > Trackpad > Point & Click > "Force Click and haptic feedback". It only appears on Force Touch trackpads ([Apple Support 102309][support-force], [Mac User Guide: Trackpad settings][support-settings]).
- Unverified: what `perform` does on a Mac with only a mouse, an older Magic Trackpad, or the setting off. Apple's docs don't say "no-op" in those words. They do say the performer reflects the input device and user preferences, and that "the system may override a call to this method" ([defaultPerformer][defaultPerformer], [perform][perform]). In practice it is expected to do nothing silently, with no error. The API gives no way to ask whether a haptic actually played.

## 2. The hard limit: a finger has to be on the trackpad

Apple's docs answer this directly:

> In some cases, the system may override a call to this method. For example, a Force Touch trackpad won't provide haptic feedback if the user isn't touching the trackpad. ([perform(_:performanceTime:)][perform])

> Haptic feedback is intended to be provided in response to a user action, such as aligning one object to another. Do not use it to provide feedback for events that are not user initiated. Excessive or unnecessary haptic feedback could be interpreted by the user as a malfunction and could encourage the user to disable haptic feedback entirely. ([NSHapticFeedbackPerformer][performer])

The HIG says the same for macOS: apps can play haptics "in response to a drag operation or force click" ([HIG, macOS][hig]).

So a timer ending while the person types, reads or is away can't be felt. If their finger happens to be resting on the pad at that moment, the call may physically play. Unverified: I found no source that tests this. Doing it on purpose also goes against Apple's "not user initiated" rule, and it would be unreliable as a signal anyway. Tempo's sounds and banners stay the way time's up gets noticed.

A developer asked on Apple's forums for a way around this, to get feedback when pressing Esc on the Touch Bar. No one answered, Apple staff included ([Developer Forums thread 70605][forum]). I found no Apple staff post that relaxes the rule.

**Private APIs (for completeness, not a recommendation).**
- The private `MultitouchSupport.framework` exposes the trackpad's actuator, and open-source tools call it directly: [HapticKey][haptickey] ("private APIs in `MultitouchSupport.framework`") and [mactic][mactic] (`MTActuatorActuate`). The forum thread above also mentions a private `CGSActuateDeviceWithPattern` ([forum][forum]).
- None of this is documented, and any macOS release can break it.
- App Store guideline 2.5.1 says "Apps may only use public APIs" ([App Review Guidelines][review]). Tempo ships outside the App Store, so the rule doesn't bind it directly. The breakage risk still applies.
- Unverified: whether the private path can actuate with no finger on the pad. Third-party reports suggest it can, but I found no primary source.

## 3. WKWebView and the bridge

**No web API.** The W3C implementation report marks WebKit "Not implemented" for the Vibration API. It says the API "Never shipped in Safari or any current WebKit-based browser", and that WebKit's standards position is "Oppose" ([W3C Vibration implementation report][w3c-report], [MDN Navigator.vibrate][mdn-vibrate], [WebKit bug 72010][webkit-bug]). `navigator.vibrate` doesn't exist in Tempo's web view.

**Bridge sketch.** This follows how `cue` already works. JS calls `native({ type: ... })` (`web/app.js:13`), and Swift switches on `type` in `userContentController(_:didReceive:)` (`mac/main.swift:529`).

```js
// web/app.js: only from a pointer handler, never from a timer tick
function haptic(kind) { if (settings.haptics !== false) native({ type: 'haptic', kind }); }
```

```swift
// mac/main.swift, in the switch in userContentController(_:didReceive:)
case "haptic":
    let p: NSHapticFeedbackManager.FeedbackPattern =
        ["alignment": .alignment, "level": .levelChange][body["kind"] as? String ?? ""] ?? .generic
    NSHapticFeedbackManager.defaultPerformer.perform(p, performanceTime: .now)
```

- Use `.now` rather than `.default`. The visual change happens in the web view, so AppKit's "next screen update" doesn't line up with it any better, and `.now` cuts the delay of the round trip through the bridge.
- The handler already runs on the main thread.
- Add `haptic` to the bridge list in `docs/ARCHITECTURE.md`.
- In a plain browser (`/app/`), `native()` already does nothing, so this degrades quietly.

## 4. Where it could fit in Tempo, ranked

The filter is simple. The haptic has to land on a pointer action the person is doing right now, on a discrete step they can also see, and do so rarely. The HIG asks for exactly that: "Avoid overusing haptics", "prefer playing short haptics that complement discrete events", "Use system-provided haptic patterns according to their documented meanings", and "Make haptics optional" ([HIG, best practices][hig]). PRODUCT.md's calm, quiet direction points the same way.

| # | Use | Pattern | Value | Risk of annoying | Note |
|---|---|---|---|---|---|
| 1 | Dragging a duration (if Tempo ever adds a drag handle on an estimate or a run bar): a bump at each 5-minute mark, and at the min or max | `.alignment` | Medium | Low | The documented use case. Only worth it once the feature exists. |
| 2 | Dragging the floating mini timer: a bump when it snaps to a screen corner or edge (if snapping is added) | `.alignment` | Low-medium | Low | Native window drag. Could use `NSAlignmentFeedbackFilter` in Swift directly. |
| 3 | Dragging a line to re-indent or move it, with a bump at each indent level (only if pointer drag of lines is added; today it's keyboard only via `moveBlock`) | `.alignment` | Low | Medium | Keyboard moves can't be felt, so this helps only mouse users. |
| 4 | Force click on a line to start it, or to peek its roll-up (`webkitmouseforcedown`) | none extra | Low | Medium | macOS already plays the force-click haptic itself ([Apple Support 102309][support-force]). A second bump would be noise. The real question is whether force click should do something at all. |
| 5 | Checking off a step by clicking its box: a small tick | `.generic` | Low | Medium | The finger is on the pad, so it fires. But it repeats the click the trackpad already gave. Skip. |
| 6 | Feel the timer ending | none | n/a | n/a | Not possible through the public API (section 2). |

## 5. Testing

- **Hardware.** You need a Mac laptop with a Force Touch trackpad, or a rechargeable Magic Trackpad, with "Force Click and haptic feedback" turned on ([Apple Support 102309][support-force]). With a mouse or an older trackpad nothing happens, and nothing errors either.
- **Native app only.** It can't be checked in a browser, Playwright or the `/app/` build. `native()` is a no-op there, and browsers have no trackpad haptic API ([W3C report][w3c-report]).
- **What to check:**
  - The bump fires while dragging and lands with the visual snap.
  - Nothing fires with your hand off the pad.
  - Nothing fires with the system setting off, or with Tempo's own toggle off.
  - It never fires on a timer tick.
- **Logging.** Have the Swift handler log each `haptic` message, so tests can tell "never sent" apart from "sent but the system dropped it". The API doesn't report which one happened.

## 6. Open questions for the owner

1. Is there any pointer interaction you want that would earn this? For example, dragging an estimate to change it, or the mini timer snapping to corners. Without one, there's nothing for haptics to do.
2. If yes, should haptics have their own toggle in Settings? The HIG asks for one ([HIG][hig]). Or is the system's trackpad setting enough?
3. Should force click on a line do anything (start it, peek it)? That's a separate decision from haptics, but it's the only pressure input Tempo could use today.
4. Confirm that time's up stays sound-and-banner only, given that a felt alert isn't possible without private APIs.

## Sources

- [NSHapticFeedbackManager][manager]: Apple Developer Documentation
- [NSHapticFeedbackManager.defaultPerformer][defaultPerformer]
- [NSHapticFeedbackPerformer][performer]
- [perform(_:performanceTime:)][perform]
- [NSHapticFeedbackManager.FeedbackPattern][pattern]: [.generic][generic], [.alignment][alignment], [.levelChange][levelChange]
- [NSHapticFeedbackManager.PerformanceTime][pt]: [.default][pt-default], [.now][pt-now], [.drawCompleted][pt-draw]
- [NSAlignmentFeedbackFilter][filter]
- [NSPressureConfiguration][pressureconf]
- [NSEvent.stage][stage]
- [Human Interface Guidelines: Playing haptics][hig]
- [Core Haptics framework][corehaptics]
- [Safari: Responding to Force Touch Events from JavaScript][safari-force] (archived, 2017)
- [W3C Vibration API implementation report][w3c-report]
- [MDN: Navigator.vibrate()][mdn-vibrate]
- [WebKit bug 72010 (original Vibration API patches)][webkit-bug]
- [Apple Support: How to use the Force Touch trackpad (102309)][support-force]
- [Mac User Guide: Change Trackpad settings][support-settings]
- [Apple Developer Forums thread 70605: Haptic Feedback advanced][forum]
- [App Review Guidelines 2.5.1][review]
- [HapticKey (niw)][haptickey], [mactic (MatMercer)][mactic]: third-party, private API, cited only to show it exists

[manager]: https://developer.apple.com/documentation/appkit/nshapticfeedbackmanager
[defaultPerformer]: https://developer.apple.com/documentation/appkit/nshapticfeedbackmanager/defaultperformer
[performer]: https://developer.apple.com/documentation/appkit/nshapticfeedbackperformer
[perform]: https://developer.apple.com/documentation/appkit/nshapticfeedbackperformer/perform(_:performancetime:)
[pattern]: https://developer.apple.com/documentation/appkit/nshapticfeedbackmanager/feedbackpattern
[generic]: https://developer.apple.com/documentation/appkit/nshapticfeedbackmanager/feedbackpattern/generic
[alignment]: https://developer.apple.com/documentation/appkit/nshapticfeedbackmanager/feedbackpattern/alignment
[levelChange]: https://developer.apple.com/documentation/appkit/nshapticfeedbackmanager/feedbackpattern/levelchange
[pt]: https://developer.apple.com/documentation/appkit/nshapticfeedbackmanager/performancetime
[pt-default]: https://developer.apple.com/documentation/appkit/nshapticfeedbackmanager/performancetime/default
[pt-now]: https://developer.apple.com/documentation/appkit/nshapticfeedbackmanager/performancetime/now
[pt-draw]: https://developer.apple.com/documentation/appkit/nshapticfeedbackmanager/performancetime/drawcompleted
[filter]: https://developer.apple.com/documentation/appkit/nsalignmentfeedbackfilter
[pressureconf]: https://developer.apple.com/documentation/appkit/nspressureconfiguration
[stage]: https://developer.apple.com/documentation/appkit/nsevent/stage
[hig]: https://developer.apple.com/design/human-interface-guidelines/playing-haptics
[corehaptics]: https://developer.apple.com/documentation/corehaptics
[safari-force]: https://developer.apple.com/library/archive/documentation/AppleApplications/Conceptual/SafariJSProgTopics/RespondingtoForceTouchEventsfromJavaScript.html
[w3c-report]: https://w3c.github.io/vibration/reports/implementation.html
[mdn-vibrate]: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate
[webkit-bug]: https://bugs.webkit.org/show_bug.cgi?id=72010
[support-force]: https://support.apple.com/en-us/102309
[support-settings]: https://support.apple.com/guide/mac-help/change-trackpad-settings-mchlp1226/mac
[forum]: https://developer.apple.com/forums/thread/70605
[review]: https://developer.apple.com/app-store/review/guidelines/#software-requirements
[haptickey]: https://github.com/niw/HapticKey
[mactic]: https://github.com/MatMercer/mactic
