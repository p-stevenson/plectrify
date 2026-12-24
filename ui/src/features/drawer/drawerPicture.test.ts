import { describe, expect, it } from 'vitest';
import {
  PATCH_COVER_CAPTION_PX,
  PATCH_PICTURE_HEIGHTS,
  PATCH_TILE_MIN_WIDTH_CAP,
  drawnPictureHeight,
  patchCoverBox,
  pluginPictureBox,
  stretchedTileBox,
  wholePictureHeight,
} from './drawerPicture';

const engine = { width: 600, height: 400 };

describe('drawnPictureHeight', () => {
  it('covers the box height at the screen scale', () => {
    expect(drawnPictureHeight(engine, { height: 72, minWidth: 56 }, 1)).toBe(72);
    expect(drawnPictureHeight(engine, { height: 72, minWidth: 56 }, 2)).toBe(144);
    expect(drawnPictureHeight(engine, { height: 72, minWidth: 56 }, 1.25)).toBe(90);
  });

  it('covers the minimum width when the picture is narrower than the box', () => {
    // A tall pedal, 200×400, in a 20-high, 30-wide chip: the width decides.
    expect(drawnPictureHeight({ width: 200, height: 400 }, { height: 20, minWidth: 30 }, 1)).toBe(
      60,
    );
  });

  it('never asks for more than the picture has', () => {
    expect(drawnPictureHeight(engine, { height: 192, minWidth: 144 }, 2.5)).toBe(400);
  });
});

describe('wholePictureHeight', () => {
  const box = { width: 160, height: 64 };

  it('fits the box by whichever side is tighter', () => {
    expect(wholePictureHeight(engine, box, 1)).toBe(64);
    expect(wholePictureHeight({ width: 600, height: 100 }, box, 1)).toBe(27);
  });

  it('follows the screen scale up to what the picture has', () => {
    expect(wholePictureHeight(engine, box, 2)).toBe(128);
    expect(wholePictureHeight(engine, box, 10)).toBe(400);
  });
});

describe('pluginPictureBox', () => {
  it('pads the picture on every side', () => {
    expect(pluginPictureBox({ width: 176, height: 116 })).toEqual({ width: 160, height: 100 });
  });
});

describe('stretchedTileBox', () => {
  const smallest = { width: 200, height: 100 };

  it('shares the leftover width between the columns that fit', () => {
    // Three columns and two 8 px gaps in 676: 220 each.
    expect(stretchedTileBox(smallest, 676)).toEqual({ width: 220, height: 110 });
  });

  it('adds a column as soon as one fits', () => {
    expect(stretchedTileBox(smallest, 616)).toEqual(smallest);
    expect(stretchedTileBox(smallest, 615).width).toBeCloseTo(303.5);
  });

  it('shrinks to a list narrower than one tile', () => {
    expect(stretchedTileBox(smallest, 150)).toEqual({ width: 150, height: 75 });
  });

  it('is the smallest box until the list is measured', () => {
    expect(stretchedTileBox(smallest, 0)).toEqual(smallest);
  });
});

describe('patchCoverBox', () => {
  it('is names only at small', () => {
    expect(patchCoverBox('small')).toBeUndefined();
  });

  it('is the picture height plus the caption band', () => {
    for (const size of ['medium', 'large', 'xlarge'] as const)
      expect(patchCoverBox(size)?.height).toBe(
        PATCH_PICTURE_HEIGHTS[size]! + PATCH_COVER_CAPTION_PX,
      );
  });

  it('is never narrower than a line of caption needs', () => {
    expect(patchCoverBox('medium')?.width).toBe(PATCH_TILE_MIN_WIDTH_CAP);
  });

  it("widens to a tone photo's shape once that is wider", () => {
    const xl = PATCH_PICTURE_HEIGHTS.xlarge!;
    expect(patchCoverBox('xlarge')?.width).toBe(Math.round((xl * 16) / 9));
  });
});
