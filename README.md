# Plantir

A web dashboard to monitor the humidity level of home plants collecting data periodically from Arduino sensors. This project uses [Supabase](https://supabase.com/) as its backend. All the firmware code for the humidity sensors is located under the [arduino](./arduino/) folder, and it can be uploaded on physical devices using the [Arduino IDE](https://www.arduino.cc/en/software/).

## Quick Start

- Ensure to have an account on Supabase and to be able to access the [project dashboard](https://supabase.com/dashboard/project/zlsmzlingdehpgglxpmk).
- Configure your local `.env` file following these steps:
  - Run `cp env.sample .env`
  - Connect to [this link](https://supabase.com/dashboard/project/_?showConnect=true&connectTab=frameworks&framework=react) and select the `plantir` project.
  - Copy-paste in the `.env` file the environment variables.
- Run the application with `npm run dev`.

## Available Commands

The following commands are defined in the `scripts` section of the `package.json` file:

- **`dev`**: Starts the development server using Vite. Run the command `npm run dev`.
- **`build`**: Builds the application for production. Run the command `npm run build`.
- **`lint`**: Runs ESLint to analyze the code and find potential issues. Run the command `npm run lint`.
- **`preview`**: Starts a preview of the production build. Run the command `npm run preview`.
- **`check:screens`**: Opens every page, dialog, menu and pop-up in Chrome at phone widths, in English and Italian, and lists what does not fit: sideways scrolling, cut-off text, touch targets under 44 px, text off the type scale, dialogs whose buttons leave the screen, and pop-ups outside it. It uses a made-up account and never reaches the network or the real database. Needs Google Chrome. Run the command `npm run check:screens`; `npm run check:screens -- --screens=plants --widths=320 --screenshots=<folder>` checks less and saves pictures.

## Deno (Edge Functions)

Edge Functions in this repository run on Deno. You need Deno installed locally to work with them (run unit tests, type-check, etc.).

Install Deno via Homebrew:

```sh
brew install deno
```

Or with the official install script:

```sh
curl -fsSL https://deno.land/install.sh | sh
```

After installation, add the Deno binary to your PATH if prompted (add the two `export` lines to your `~/.zshrc` and run `source ~/.zshrc`). Verify with `deno --version`.

### Running Edge Function unit tests

```sh
cd supabase && deno task test
```

To type-check every edge function with its own import map, as deploy bundles it, without running the tests:

```sh
cd supabase && deno task check
```

### VSCode Extension

Install the `denoland.vscode-deno` extension for syntax highlighting, type checking, and IntelliSense inside the `supabase/functions/` directory.

## Arduino IDE

To edit and upload the firmware code for the humidity sensors, it's suggested to use the official Arduino IDE. Follow these steps to setup your development environment:

1. Go to _Arduino IDE_ > _Preferences_ > _Settings_ and change the **Sketchbook location** folder to the [arduino](./arduino/) folder of this repository.

2. Ensure to install in the Arduino IDE the correct driver for the board you are using for your devices (e.g. Nano ESP32). Go to _Tools_ > _Board_ > _Boards Manager_ and type your board name to install the driver.

3. Go to `Sketchbook` in the IDE, select the project you want to work on (e.g `humidity_remote_controlled`), open its `sketch.yaml` file and manually install its dependency from the `Library Manager` of the IDE (just copy-paste each dependency name and click on _INSTALL_).

#### Upload the code

For FireBeetle 2 ESP32-C5/C6 remote firmware updates (over the air), set **Tools → Partition Scheme** to **Minimal SPIFFS (1.9MB APP with OTA / 190KB SPIFFS)** and **Flash Size** to **4MB** before uploading. See [Firmware releases](./docs/firmware-releases.md) for the full release workflow.

Double click on the board button to switch in "Bootloader" mode (stable green light), then Upload the code from the IDE by clicking _Sketch_ > _Upload_ in the toolbar.

#### Execute the code

Remove the USB cable from your board and then plug it again, the code will run automatically.

## Hardware wiring

Production devices use **FireBeetle 2 ESP32-C5** or **FireBeetle 2 ESP32-C6**. Ground and the analog signal pin are the same; probe power is not, because the C6 3.3 V pin stays on in deep sleep:

- **C5:** probe VCC → `3V3_C`, analog out → `A1`, ground → `GND`
- **C6:** probe VCC → `A3`, analog out → `A1`, ground → `GND` — do not use `3V3`

Full assembly steps (including battery and case) are in [Assembling](./docs/assembling.md). Board pin notes are in [Electronics](./docs/electronics.md).

## Documentation

[Supabase](./docs/supabase.md) • [Electronics](./docs/electronics.md) • [Assembling](./docs/assembling.md) • [Firmware releases](./docs/firmware-releases.md) • [Roadmap](./docs/roadmap/index.md)
