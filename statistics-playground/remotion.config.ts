import { Config } from '@remotion/cli/config';

// Use the pre-installed headless Chromium when available (CI / containers).
// Remove this line to let Remotion download its own browser.
if (process.env.REMOTION_CHROME) Config.setBrowserExecutable(process.env.REMOTION_CHROME);
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setCodec('h264');
Config.setCrf(16);
Config.setPixelFormat('yuv420p');
