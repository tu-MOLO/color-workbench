import { contrastHex, evaluateContrast } from './contrast';
import { suggestFix } from './fix';
import { buildRoles, harmonyHues, makePalette } from './harmony';
import { analyzeEmotion } from './emotion';
import { simulateHex } from './cvd';
import { deltaE00Hex, deltaEOK, hexToRgb, hueShift, parseColorInput, relativeLuminance, rgbToHex, rgbToOklch } from './color';
import { fingerprintOf } from './storage';
import {
  SCHEME_LIGHTNESS_LABELS,
  SCHEME_ROLE_ORDER,
  SCHEME_STYLE_LABELS,
  SCHEME_TIME_LABELS,
  generateSchemes,
  makeSchemeVariants,
  makeTimeVariants,
  schemePickList,
  shuffleScheme
} from './scheme';
import {
  addColors,
  addGroup,
  aggregateBoard,
  boardFingerprint,
  buildShadeLadder,
  createBoard,
  mixColors,
  pushBoardVersion,
  removeBoardVersion,
  removeColors,
  reorderColors,
  restoreBoardVersion,
  setColorLocked,
  toggleGroupMember
} from './board';
import { boardToAco, boardToAse, boardToCsv, boardToJson, boardToProcreate } from './board-export';

let failed = 0;
const check = (name: string, condition: boolean, detail: string) => {
  if (!condition) failed += 1;
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
};

const shortHex = hexToRgb('#F63');
check('HEX 短格式解析', shortHex?.r === 255 && shortHex.g === 102 && shortHex.b === 51, JSON.stringify(shortHex));

const parsedRgb = parseColorInput('rgb(255, 107, 53)');
check('RGB 解析', parsedRgb?.rgb.r === 255 && parsedRgb.rgb.g === 107 && parsedRgb.rgb.b === 53, JSON.stringify(parsedRgb));

const parsedHsl = parseColorInput('hsl(19, 100%, 60%)');
check('HSL 解析', !!parsedHsl && Math.abs(parsedHsl.rgb.r - 255) <= 1, JSON.stringify(parsedHsl?.rgb));

const parsedCmyk = parseColorInput('cmyk(0, 58, 79, 0)');
check('CMYK 解析', !!parsedCmyk && Math.abs(parsedCmyk.rgb.r - 255) <= 2, JSON.stringify(parsedCmyk?.rgb));

check('非法 HEX 拒绝', parseColorInput('#GG0000') === null, '');
check('黑色亮度为 0', relativeLuminance({ r: 0, g: 0, b: 0 }) === 0, '');
check('白色亮度为 1', Math.abs(relativeLuminance({ r: 255, g: 255, b: 255 }) - 1) < 1e-9, '');
check('黑白对比度 21.00', Math.abs(contrastHex('#000000', '#FFFFFF') - 21) < 0.001, contrastHex('#000000', '#FFFFFF').toFixed(3));

const gray = evaluateContrast('#777777', '#FFFFFF');
check('灰色正文不达标', gray.ratio < 4.5 && gray.level === 'Fail', `${gray.ratio}:1 ${gray.level}`);

const fixed = suggestFix('#777777', '#FFFFFF', 4.5);
check('一键修复达标', fixed.solvable && fixed.afterRatio >= 4.5, `${fixed.before} -> ${fixed.after} ${fixed.afterRatio}:1`);
check('修复色相漂移 ≤3°', fixed.hueShift <= 3, `ΔH ${fixed.hueShift}° ΔE ${fixed.deltaE}`);
check('修复确实改动', fixed.after !== fixed.before, '');

const triadic = harmonyHues('#FF6B35', 'triadic');
check('三角色相间隔 120°', Math.abs(((triadic[1] - triadic[0] + 360) % 360) - 120) < 0.6 && Math.abs(((triadic[2] - triadic[1] + 360) % 360) - 120) < 0.6, triadic.map((h) => h.toFixed(1)).join(' / '));

const roles = buildRoles('#FF6B35', 'triadic');
const textRatio = contrastHex(roles.roles.text, roles.roles.background);
check('生成方案正文 ≥ 4.5', textRatio >= 4.5, `${textRatio.toFixed(2)}:1`);
check('生成方案 5 角色齐全', ['background', 'surface', 'text', 'primary', 'accent'].every((role) => /^#[0-9A-F]{6}$/.test(roles.roles[role as keyof typeof roles.roles])), '');

const palette = makePalette('#FF6B35', 'complementary');
check('方案主色保持原值', palette.roles.primary === '#FF6B35', palette.roles.primary);

const emotion = analyzeEmotion('#FF6B35');
check('情绪含温暖/活力', ['活力', '温暖', '治愈'].includes(emotion.primary) || emotion.secondary.includes('温暖'), `${emotion.primary} / ${emotion.secondary.join('、')} / ${emotion.confidence}`);
check('情绪有规则解释', emotion.explain.length >= 3, `${emotion.explain.length} 条`);

const deepEmotion = analyzeEmotion('#111111');
check('深色情绪为深邃', ['深邃', '沉稳'].includes(deepEmotion.primary), deepEmotion.primary);

const simulatedGray = simulateHex('#808080', 'deuteranopia');
const grayRgb = hexToRgb(simulatedGray)!;
check('灰度色盲模拟仍为灰', Math.max(grayRgb.r, grayRgb.g, grayRgb.b) - Math.min(grayRgb.r, grayRgb.g, grayRgb.b) <= 2, simulatedGray);

const simulatedRed = simulateHex('#FF0000', 'protanopia');
check('红色盲模拟改变色值', simulatedRed !== '#FF0000', simulatedRed);

check('相同色 ΔE00 为 0', Math.abs(deltaE00Hex('#FF6B35', '#FF6B35')) < 1e-6, '');
check('修复后色相偏移计算', hueShift('#777777', fixed.after) <= 3, '');

const fp1 = fingerprintOf(['#FFFFFF', '#000000', '#FF6B35']);
const fp2 = fingerprintOf(['#FFFFFF', '#000000', '#FF6B35']);
const fp3 = fingerprintOf(['#FFFFFF', '#000000', '#FF6B36']);
check('收藏指纹稳定', fp1 === fp2, fp1);
check('收藏指纹区分', fp1 !== fp3, `${fp1} vs ${fp3}`);

check('十六进制回写', rgbToHex({ r: 255, g: 107, b: 53 }) === '#FF6B35', rgbToHex({ r: 255, g: 107, b: 53 }));

const boardBase = createBoard('测试画板');
const added = addColors(boardBase, [
  { hex: '#FF0000', name: '天空' },
  { hex: '#0000FF', name: '水面' },
  { hex: '#00FF00', name: '草地' }
]);
check('色板可加入任意颜色', added.board.colors.length === 3 && added.ids.length === 3, `${added.board.colors.length} 色`);
check('色板指纹稳定', boardFingerprint(added.board) === boardFingerprint({ ...added.board }), boardFingerprint(added.board));
check('色板指纹区分', boardFingerprint(added.board) !== boardFingerprint({ ...added.board, colors: added.board.colors.slice(0, 2) }), '');

const reordered = reorderColors(added.board, added.ids[2], added.ids[0]);
check('色板拖拽排序', reordered.colors[0].id === added.ids[2], reordered.colors.map((color) => color.name).join(' / '));

const groupResult = addGroup(added.board, '场景 A', [added.ids[0]]);
check('新建色组并记录成员', groupResult.board.groups[0].colorIds.includes(added.ids[0]), groupResult.group.name);
const multiGroup = toggleGroupMember(groupResult.board, groupResult.group.id, added.ids[1]);
check('同一颜色可分属多个色组', multiGroup.groups[0].colorIds.length === 2, `${multiGroup.groups[0].colorIds.length} 色`);
const removedColor = removeColors(multiGroup, [added.ids[0]]);
check('删除颜色同步移出色组', removedColor.colors.length === 2 && removedColor.groups[0].colorIds.length === 1, '');

const locked = setColorLocked(added.board, [added.ids[0]], true);
check('颜色锁定状态', locked.colors[0].locked === true && locked.colors[1].locked === false, '');

const versioned = pushBoardVersion(added.board, '初稿');
check('版本快照保存', versioned.versions?.length === 1 && versioned.versions[0].colors.length === 3, versioned.versions?.[0].name ?? '');
const changedAfterVersion = removeColors(versioned, [added.ids[0]]);
const restoredVersion = restoreBoardVersion(changedAfterVersion, versioned.versions![0].id);
check('版本恢复颜色与色组', restoredVersion.colors.length === 3, `${restoredVersion.colors.length} 色`);
const versionRemoved = removeBoardVersion(restoredVersion, versioned.versions![0].id);
check('版本快照可删除', versionRemoved.versions?.length === 0, '');

const mixedOklab = mixColors(['#FF0000', '#0000FF'], [50, 50], 'oklab');
const mixedSrgb = mixColors(['#FF0000', '#00FF00'], [100, 0], 'srgb');
const mixedPigment = mixColors(['#FF0000', '#FFD700', '#0000FF'], [40, 40, 20], 'pigment');
check('OKLab 混合输出有效 HEX', /^#[0-9A-F]{6}$/.test(mixedOklab) && mixedOklab !== '#FF0000', mixedOklab);
check('sRGB 100% 权重保持端点', mixedSrgb === '#FF0000', mixedSrgb);
check('颜料近似混合输出有效 HEX', /^#[0-9A-F]{6}$/.test(mixedPigment), mixedPigment);

const ladder = buildShadeLadder('#FF6B35', 'lightness', { steps: 5, span: 0.35, lockEnds: true });
check('色阶生成 5 阶', ladder.length === 5, ladder.map((stop) => stop.hex).join(' '));
check('色阶端点锁定', ladder[0].locked && ladder[4].locked && !ladder[2].locked, '');
check('色阶输出有效 HEX', ladder.every((stop) => /^#[0-9A-F]{6}$/.test(stop.hex)), '');

const aggregate = aggregateBoard(added.board);
check('氛围聚合颜色数', aggregate.count === 3, `${aggregate.count}`);
check('冷暖比例可计算', aggregate.warmRatio > 0 && aggregate.coolRatio > 0, `暖 ${aggregate.warmRatio} / 冷 ${aggregate.coolRatio}`);
check('色相跨度在 0–360', aggregate.hueSpan > 0 && aggregate.hueSpan <= 360, `${aggregate.hueSpan}°`);
check('明度分布分桶合计', aggregate.lightnessBuckets.reduce((sum, bucket) => sum + bucket.count, 0) === 3, '');
check('氛围描述可生成', aggregate.moodText.length > 4, aggregate.moodText);

const procreate = JSON.parse(boardToProcreate(added.board));
check('Procreate 色板为 JSON 数组', Array.isArray(procreate) && procreate[0].colors.length === 3, `${procreate[0]?.colors?.length}`);
const boardJson = JSON.parse(boardToJson(added.board));
check('色板 JSON 保留命名与标签', boardJson.colors[0].name === '天空' && Array.isArray(boardJson.colors[0].tags), boardJson.colors[0].name);
check('色板 CSV 含表头与名称', boardToCsv(added.board).split('\n')[0].includes('名称') && boardToCsv(added.board).includes('天空'), '');
check('ASE 二进制可生成', boardToAse(added.board).size > 12, `${boardToAse(added.board).size} bytes`);
check('ACO 二进制可生成', boardToAco(added.board).size > 4, `${boardToAco(added.board).size} bytes`);

const medianLightness = (hexes: string[]): number => {
  const values = hexes
    .map((hex) => hexToRgb(hex))
    .filter((rgb): rgb is { r: number; g: number; b: number } => !!rgb)
    .map((rgb) => rgbToOklch(rgb).l)
    .sort((a, b) => a - b);
  if (!values.length) return 0;
  const mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
};
/** 8 位 HEX 往返对 OKLCH 明度与色相约有 0.003 的量化误差，区间断言留此容差。 */
const MEDIAN_TOL = 0.003;

const schemeCandidates = generateSchemes('#FF6B35');
check('方案候选恒为 3 个', schemeCandidates.length === 3, `${schemeCandidates.length} 个`);
check('方案默认 5 色', schemeCandidates.every((item) => item.colors.length === 5), schemeCandidates.map((item) => item.colors.length).join('/'));
check(
  '方案角色取前 N 项',
  schemeCandidates.every((item) => item.colors.every((color, index) => color.role === SCHEME_ROLE_ORDER[index])),
  schemeCandidates[0].colors.map((color) => color.role).join('、')
);
check(
  '方案基准色与关系一致',
  schemeCandidates.every((item) => item.baseHex === '#FF6B35' && item.relation === 'analogous'),
  schemeCandidates.map((item) => `${item.baseHex}/${item.relation}`).join(' ')
);
const candidateMedians = schemeCandidates.map((item) => medianLightness(item.colors.map((color) => color.hex)));
check(
  '首个候选明度落在中间调 0.48–0.62',
  candidateMedians[0] >= 0.48 - MEDIAN_TOL && candidateMedians[0] <= 0.62 + MEDIAN_TOL,
  candidateMedians[0].toFixed(3)
);
const otherMedians = candidateMedians.slice(1).sort((a, b) => a - b);
check(
  '三候选覆盖亮调 0.68–0.84 与暗调 0.28–0.46',
  otherMedians[0] >= 0.28 - MEDIAN_TOL &&
    otherMedians[0] <= 0.46 + MEDIAN_TOL &&
    otherMedians[1] >= 0.68 - MEDIAN_TOL &&
    otherMedians[1] <= 0.84 + MEDIAN_TOL,
  otherMedians.map((value) => value.toFixed(3)).join(' / ')
);

const customLightness = generateSchemes('#FF6B35', { lightness: 'dark' });
check(
  '传入明度档作为首个候选',
  medianLightness(customLightness[0].colors.map((color) => color.hex)) >= 0.28 - MEDIAN_TOL &&
    medianLightness(customLightness[0].colors.map((color) => color.hex)) <= 0.46 + MEDIAN_TOL &&
    medianLightness(customLightness[1].colors.map((color) => color.hex)) >= 0.68 - MEDIAN_TOL,
  customLightness.map((item) => medianLightness(item.colors.map((color) => color.hex)).toFixed(3)).join(' / ')
);

const sixColors = generateSchemes('#2E6F95', { count: 6, relation: 'triadic' })[0];
check('色数按 count 生成', sixColors.colors.length === 6, `${sixColors.colors.length} 色`);
const highlight = sixColors.colors.find((color) => color.role === '高光');
const primaryColor = sixColors.colors.find((color) => color.role === '主色')!;
const highlightGap = highlight
  ? rgbToOklch(hexToRgb(highlight.hex)!).l - rgbToOklch(hexToRgb(primaryColor.hex)!).l
  : 0;
check('高光比主色高 0.20–0.32', highlightGap >= 0.2 && highlightGap <= 0.32, highlightGap.toFixed(3));
const neutral = sixColors.colors.find((color) => color.role === '中性色');
const neutralChroma = neutral ? rgbToOklch(hexToRgb(neutral.hex)!).c : 1;
check('中性色彩度 ≤0.055', neutralChroma <= 0.055, neutralChroma.toFixed(3));

// 越界 count 只能用断言绕过字面量类型
const clampedLow = generateSchemes('#FF6B35', { count: 2 as unknown as 3 })[0];
const clampedHigh = generateSchemes('#FF6B35', { count: 9 as unknown as 3 })[0];
check('色数越界夹到 3–6', clampedLow.colors.length === 3 && clampedHigh.colors.length === 6, `${clampedLow.colors.length}/${clampedHigh.colors.length}`);

const fallback = generateSchemes('not-a-color')[0];
check('非法基准色回落 #FF6B35', fallback.baseHex === '#FF6B35', fallback.baseHex);
check(
  '明度档标签齐全',
  SCHEME_LIGHTNESS_LABELS.light === '亮调' && SCHEME_LIGHTNESS_LABELS.mid === '中间调' && SCHEME_LIGHTNESS_LABELS.dark === '暗调',
  `${SCHEME_LIGHTNESS_LABELS.light}/${SCHEME_LIGHTNESS_LABELS.mid}/${SCHEME_LIGHTNESS_LABELS.dark}`
);

const shuffleInput = {
  ...schemeCandidates[1],
  colors: schemeCandidates[1].colors.map((color, index) => ({ ...color, locked: index === 0 || index === 2 }))
};
const shuffleSnapshot = shuffleInput.colors.map((color) => color.hex).join(',');
const shuffled = shuffleScheme(shuffleInput);
check('洗牌保持颜色数量与 id', shuffled.colors.length === shuffleInput.colors.length && shuffled.id === shuffleInput.id, `${shuffled.colors.length} 色`);
check(
  '洗牌保持锁定色不变',
  shuffled.colors.every((color, index) => !shuffleInput.colors[index].locked || color.hex === shuffleInput.colors[index].hex),
  shuffled.colors.filter((color) => color.locked).map((color) => color.hex).join(' ')
);
check(
  '洗牌至少改变一个未锁定色',
  shuffled.colors.some((color, index) => !color.locked && color.hex !== shuffleInput.colors[index].hex),
  ''
);
check('洗牌不修改入参', shuffleInput.colors.map((color) => color.hex).join(',') === shuffleSnapshot && shuffled !== shuffleInput, '');

const allLocked = { ...shuffleInput, colors: shuffleInput.colors.map((color) => ({ ...color, locked: true })) };
check('全部锁定时原样返回', shuffleScheme(allLocked) === allLocked, '');

const variants = makeSchemeVariants(schemeCandidates[0]);
check('变体恒为 3 个', variants.length === 3, `${variants.length} 个`);
const variantMedians = variants.map((item) => medianLightness(item.colors.map((color) => color.hex)));
check(
  '变体覆盖亮/中/暗三档',
  variantMedians[0] >= 0.68 - MEDIAN_TOL && variantMedians[0] <= 0.84 + MEDIAN_TOL &&
    variantMedians[1] >= 0.48 - MEDIAN_TOL && variantMedians[1] <= 0.62 + MEDIAN_TOL &&
    variantMedians[2] >= 0.28 - MEDIAN_TOL && variantMedians[2] <= 0.46 + MEDIAN_TOL,
  variantMedians.map((value) => value.toFixed(3)).join(' / ')
);
check(
  '变体保持锁定色不变',
  makeSchemeVariants(shuffleInput).every((item) =>
    item.colors.every((color, index) => !color.locked || color.hex === shuffleInput.colors[index].hex)
  ),
  ''
);

const pickList = schemePickList(schemeCandidates[0]);
check(
  '取色清单按顺序映射用途',
  pickList.length === schemeCandidates[0].colors.length &&
    pickList.every((item, index) => item.hex === schemeCandidates[0].colors[index].hex && item.role === schemeCandidates[0].colors[index].role),
  pickList.map((item) => `${item.role}:${item.hex}`).join(' ')
);

const TIME_MOODS = ['morning', 'day', 'dusk', 'night'] as const;
const timeVariants = makeTimeVariants(schemeCandidates[0]);
check('时间变体恒为 4 个', timeVariants.length === 4, `${timeVariants.length} 个`);
check(
  '时间变体顺序与命名',
  timeVariants.every((item, index) => item.name.endsWith(SCHEME_TIME_LABELS[TIME_MOODS[index]])),
  timeVariants.map((item) => item.name).join(' / ')
);
check(
  '时间变体 id 重新生成',
  new Set(timeVariants.map((item) => item.id)).size === 4 &&
    timeVariants.every((item) => item.id !== schemeCandidates[0].id),
  ''
);
check(
  '昼变体保持原色',
  timeVariants[1].colors.every((color, index) => color.hex === schemeCandidates[0].colors[index].hex),
  timeVariants[1].colors.map((color) => color.hex).join(' ')
);
const timeLockedInput = {
  ...schemeCandidates[0],
  colors: schemeCandidates[0].colors.map((color, index) => ({ ...color, locked: index === 0 }))
};
const timeSnapshot = timeLockedInput.colors.map((color) => `${color.id}:${color.hex}:${color.name}`).join(',');
const timeLocked = makeTimeVariants(timeLockedInput);
check(
  '时间变体保持锁定色原样',
  timeLocked.every(
    (item) =>
      item.colors[0].hex === timeLockedInput.colors[0].hex &&
      item.colors[0].id === timeLockedInput.colors[0].id &&
      item.colors[0].name === timeLockedInput.colors[0].name
  ),
  ''
);
check(
  '时间变体不修改入参',
  timeLockedInput.colors.map((color) => `${color.id}:${color.hex}:${color.name}`).join(',') === timeSnapshot,
  ''
);
const baseMedian = medianLightness(schemeCandidates[0].colors.map((color) => color.hex));
check(
  '夜晚变体更暗',
  medianLightness(timeVariants[3].colors.map((color) => color.hex)) < baseMedian,
  medianLightness(timeVariants[3].colors.map((color) => color.hex)).toFixed(3)
);
check(
  '晨变体更亮',
  medianLightness(timeVariants[0].colors.map((color) => color.hex)) > baseMedian,
  medianLightness(timeVariants[0].colors.map((color) => color.hex)).toFixed(3)
);

// 生成质量：低彩度基准不发灰、风格档拉开彩度、参考图校正限主用途角色、区分度保护
const grayCandidates = generateSchemes('#8A8A8A');
const grayPrimaryChroma = rgbToOklch(hexToRgb(grayCandidates[0].colors[0].hex)!).c;
check('低彩度基准主色彩度 ≥0.10', grayPrimaryChroma >= 0.1, grayPrimaryChroma.toFixed(3));

const grayNeutralHex = grayCandidates[0].colors.find((color) => color.role === '中性色')!.hex;
const grayNeutralChroma = rgbToOklch(hexToRgb(grayNeutralHex)!).c;
check('中性色彩度在 0.03–0.055', grayNeutralChroma >= 0.03 && grayNeutralChroma <= 0.055, grayNeutralChroma.toFixed(3));

const softPrimaryChroma = rgbToOklch(hexToRgb(generateSchemes('#FF6B35', { style: 'soft' })[0].colors[0].hex)!).c;
const vividPrimaryChroma = rgbToOklch(hexToRgb(generateSchemes('#FF6B35', { style: 'vivid' })[0].colors[0].hex)!).c;
check('vivid 主色彩度大于 soft', vividPrimaryChroma > softPrimaryChroma, `${softPrimaryChroma.toFixed(3)} → ${vividPrimaryChroma.toFixed(3)}`);
check(
  '风格标签齐全',
  SCHEME_STYLE_LABELS.soft === '柔和' && SCHEME_STYLE_LABELS.balanced === '均衡' && SCHEME_STYLE_LABELS.vivid === '鲜明',
  `${SCHEME_STYLE_LABELS.soft}/${SCHEME_STYLE_LABELS.balanced}/${SCHEME_STYLE_LABELS.vivid}`
);

const maxPairDeltaOf = (hexes: string[]): number => {
  const rgbs = hexes.map((hex) => hexToRgb(hex)).filter((rgb): rgb is { r: number; g: number; b: number } => !!rgb);
  let max = 0;
  for (let i = 0; i < rgbs.length; i += 1) {
    for (let j = i + 1; j < rgbs.length; j += 1) {
      max = Math.max(max, deltaEOK(rgbs[i], rgbs[j]));
    }
  }
  return max;
};
const graySpread = maxPairDeltaOf(grayCandidates[0].colors.map((color) => color.hex));
check('低彩度基准区分度保护生效', graySpread >= 22, graySpread.toFixed(1));

// 阴影不在 6 色生成范围内，非替换白名单由 EXTRACTED_ROLES 统一保证
const hexOfRole = (scheme: typeof sixColors, role: string): string =>
  scheme.colors.find((color) => color.role === role)!.hex;
const correctedSix = generateSchemes('#2E6F95', {
  count: 6,
  relation: 'triadic',
  extracted: [primaryColor.hex, neutral!.hex, highlight!.hex]
})[0];
check('参考图校正命中主用途角色', hexOfRole(correctedSix, '主色') === primaryColor.hex, hexOfRole(correctedSix, '主色'));
check(
  '参考图校正不命中中性色/高光',
  hexOfRole(correctedSix, '中性色') === neutral!.hex && hexOfRole(correctedSix, '高光') === highlight!.hex,
  `${hexOfRole(correctedSix, '中性色')} / ${hexOfRole(correctedSix, '高光')}`
);

// C-SCHEME-QUALITY@2：显式角色色相表与「角色基准 + 档位偏移」明度体系
const lchOf = (hex: string) => rgbToOklch(hexToRgb(hex)!);
const hueDistance = (a: number, b: number): number => {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
};

const baseHue = lchOf(schemeCandidates[0].baseHex).h;
// 8 位 HEX 往返使 OKLCH 色相带约 ±1° 量化误差
const analogousMaxOffset = Math.max(
  ...schemeCandidates[0].colors.map((color) => hueDistance(lchOf(color.hex).h, baseHue))
);
check('analogous 五色色相偏移 ≤25°', analogousMaxOffset <= 26, analogousMaxOffset.toFixed(1));

const triadicScheme = generateSchemes('#FF6B35', { relation: 'triadic' })[0];
const triadicHueGap = hueDistance(lchOf(triadicScheme.colors[0].hex).h, lchOf(triadicScheme.colors[1].hex).h);
// sRGB 色域裁剪导致 OKLCH 色相漂移，容差 6°
check('triadic 辅助色与主色色相差 120°±6°', Math.abs(triadicHueGap - 120) <= 6, triadicHueGap.toFixed(1));

const midScheme = generateSchemes('#FF6B35')[0];
const midPrimaryL = lchOf(midScheme.colors[0].hex).l;
const midAccentL = lchOf(midScheme.colors[3].hex).l;
check('mid 档点缀色明度高于主色', midAccentL > midPrimaryL, `${midAccentL.toFixed(3)} > ${midPrimaryL.toFixed(3)}`);

const darkScheme = generateSchemes('#FF6B35', { lightness: 'dark' })[0];
const darkPrimaryL = lchOf(darkScheme.colors[0].hex).l;
check('dark 档主色明度 ≥0.40', darkPrimaryL >= 0.4 - MEDIAN_TOL, darkPrimaryL.toFixed(3));

const neutralChromaAll = schemeCandidates.map((item) => lchOf(item.colors[4].hex).c);
check(
  '任何档位中性色彩度 ≤0.055',
  neutralChromaAll.every((value) => value <= 0.055),
  neutralChromaAll.map((value) => value.toFixed(3)).join(' / ')
);

// C-SCHEME-QUALITY@3：暗调层次与方案命名
check('暗调主色明度 ≥0.42', darkPrimaryL >= 0.42 - MEDIAN_TOL, darkPrimaryL.toFixed(3));

const darkTransitionHex = darkScheme.colors.find((color) => color.role === '过渡色')!.hex;
// 主-辅在协调方案中本应接近，不纳入阈值；只看过渡色与其余三个主用途角色的距离
const darkTransitionDeltas = darkScheme.colors
  .filter((color) => color.role === '主色' || color.role === '辅助色' || color.role === '点缀色')
  .map((color) => deltaEOK(hexToRgb(darkTransitionHex)!, hexToRgb(color.hex)!));
const darkTransitionMinDelta = Math.min(...darkTransitionDeltas);
/** 8 位 HEX 往返在 ΔEOK 上约有 0.5 的量化误差。 */
const DELTA_TOL = 0.5;
check(
  '暗调过渡色与主/辅/点缀三色 ΔE ≥18',
  darkTransitionMinDelta >= 18 - DELTA_TOL,
  darkTransitionDeltas.map((value) => value.toFixed(1)).join(' / ')
);

const candidateLightnessLabels = [
  SCHEME_LIGHTNESS_LABELS.mid,
  SCHEME_LIGHTNESS_LABELS.light,
  SCHEME_LIGHTNESS_LABELS.dark
];
check(
  '方案名含明度标签且不含 HEX',
  schemeCandidates.every(
    (item, index) => item.name.includes(candidateLightnessLabels[index]) && !item.name.includes('#')
  ),
  schemeCandidates.map((item) => item.name).join(' / ')
);

console.log(`\n${failed ? `${failed} 项失败` : '全部通过'}`);
if (failed) throw new Error(`色彩引擎自测失败：${failed} 项`);