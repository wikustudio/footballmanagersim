import type { KitCollarStyle, KitPatternId, KitSponsorStyle } from '../types';

export type OfficialKitTuple = readonly [
  pattern: KitPatternId,
  collar: KitCollarStyle,
  primary: string,
  secondary: string,
  trim: string,
  shorts: string,
  socks: string,
];

export interface OfficialClubKitSpec {
  /** Authentic real-world front-of-shirt sponsor wordmark (mod-only, <= 16 chars) */
  sponsor: string;
  /** Visual print style matching the real sponsor's shirt presentation */
  sponsorStyle?: KitSponsorStyle;
  /** Official Home strip [pattern, collar, primary, secondary, trim, shorts, socks] */
  home: OfficialKitTuple;
  /** Official Away strip [pattern, collar, primary, secondary, trim, shorts, socks] */
  away: OfficialKitTuple;
}

export const mkKit = (
  sponsor: string,
  home: OfficialKitTuple,
  away: OfficialKitTuple,
  sponsorStyle: KitSponsorStyle = 'clean'
): OfficialClubKitSpec => ({
  sponsor,
  sponsorStyle,
  home,
  away,
});
