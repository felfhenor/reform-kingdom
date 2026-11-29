// Handler layers, highest first: a layer's handlers win over every layer below it.
export const FF_GAMEPAD_PRIORITY = {
  dialog: 300,
  tutorial: 275,
  popover: 260,
  pauseMenu: 250,
  modal: 200,
  overlay: 100,
  pageMode: 10,
  page: 0,
  global: -50,
} as const;
