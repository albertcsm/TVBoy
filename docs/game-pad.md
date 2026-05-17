# Gamepad Input on Samsung TV

This app supports Xbox-style controllers through the Web Gamepad API instead of relying only on Tizen key events.

## Why

Samsung TV may translate some gamepad buttons into TV navigation or system actions. In testing with an Xbox controller:

- A was recognized as OK/CENTER.
- Y was not useful through normal key handling.
- X and B could map to Samsung TV menu/back behavior.

That behavior is not usually fixed with `config.xml` remapping. For game controls, read controller state directly with `navigator.getGamepads()`.

## Current Mapping

The app polls the first connected gamepad each animation frame.

```text
D-pad or left stick -> Game Boy D-pad / selector navigation
A                  -> Game Boy B / confirm selected ROM
B                  -> Game Boy A / confirm selected ROM
X                  -> save state
Y                  -> load latest state
L1                 -> hold for slow motion
R1                 -> hold to fast-forward
L2                 -> pause/resume
R2                 -> toggle debug mode on TV
Start              -> Game Boy Start
View               -> return from player to game selection
Guide/Menu         -> return from player to game selection, when exposed
```

The app passes `swapButtonsForXbox: true` to `InputController`, so this A/B swap applies to gamepad input only. Keyboard `Z` remains Game Boy A, and keyboard `X` remains Game Boy B.

The button indexes follow the common standard gamepad layout:

```text
0 A
1 B
2 X
3 Y
4 L1
5 R1
6 L2
7 R2
8 View / Back
9 Start
12 D-pad up
13 D-pad down
14 D-pad left
15 D-pad right
16 Guide/Menu, if exposed by the browser and device
```

Left stick movement is read from axes `0` and `1`, with a deadzone before movement is accepted. Start, View, and Guide/Menu depend on what the TV browser exposes for the connected controller.

## Debug Overlay

When debug mode is enabled, gamepad input appears as labels such as:

```text
PAD LEFT
PAD A
PAD X
PAD R2
```

Enable debug mode:

- Browser: open the app with `?debug=1`
- Samsung TV remote: press `0` or the blue color key
- Samsung TV gamepad: press `R2`

Browser preview does not restore stored debug mode on startup, and input buttons do not toggle debug there.

## Tizen Notes

Mandatory TV keys such as arrows, OK, and back can arrive as keyboard events. Non-mandatory TV remote keys need registration through `tizen.tvinputdevice.registerKey()`, plus the `http://tizen.org/privilege/tv.inputdevice` privilege in `config.xml`.

Gamepad buttons are separate from that flow. Use the browser Gamepad API for gamepad-specific input.
