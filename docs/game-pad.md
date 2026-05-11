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
D-pad or left stick -> snake movement
A                  -> start/restart
Y                  -> toggle debug mode
B, X               -> shown in debug overlay only
L1, R1, L2, R2     -> shown in debug overlay only
```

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
12 D-pad up
13 D-pad down
14 D-pad left
15 D-pad right
```

Left stick movement is read from axes `0` and `1`, with a deadzone before movement is accepted.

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
- Xbox controller: press `Y`

## Tizen Notes

Mandatory TV keys such as arrows, OK, and back can arrive as keyboard events. Non-mandatory TV remote keys need registration through `tizen.tvinputdevice.registerKey()`, plus the `http://tizen.org/privilege/tv.inputdevice` privilege in `config.xml`.

Gamepad buttons are separate from that flow. Use the browser Gamepad API for gamepad-specific input.
