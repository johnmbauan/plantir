import type { Preview } from "@storybook/react-vite";
import { MantineProvider } from "@mantine/core";
import "@/index.css";
import "@/i18n";
import { theme } from "@/theme";

const preview: Preview = {
  decorators: [
    (Story) => (
      <MantineProvider theme={theme}>
        <div style={{ margin: "0 auto", maxWidth: 960, padding: 24 }}>
          <Story />
        </div>
      </MantineProvider>
    ),
  ],
  parameters: {
    a11y: {
      test: "todo",
    },
    controls: {
      expanded: true,
    },
    layout: "fullscreen",
  },
};

export default preview;
