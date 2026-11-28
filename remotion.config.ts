import { Config } from '@remotion/cli/config';

// 設定高品質 JPEG 影格輸出與覆蓋既有檔案
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setOverwriteOutput(true);
