import { Dimensions } from 'react-native';

const { width: W, height: H } = Dimensions.get('window');

// Reference design width — iPhone 14 / Pixel 6a
const BASE_W = 390;

/** Scale a pixel value designed for 390px to the actual screen width. */
export const rs = (size: number): number => Math.round((W / BASE_W) * size);

/** Width percentage — wp(5) = 5% of screen width */
export const wp = (pct: number): number => Math.round((pct / 100) * W);

/** Height percentage — hp(10) = 10% of screen height */
export const hp = (pct: number): number => Math.round((pct / 100) * H);
