export type PaletteLibraryGroup =
  | 'chinese'
  | 'macaron'
  | 'marker'
  | 'art'
  | 'morandi'
  | 'retro'
  | 'neon'
  | 'earth'
  | 'pop'
  | 'cream';

export interface LibraryPaletteColor {
  name: string;
  hex: string;
}

export interface LibraryPalette {
  id: string;
  name: string;
  description?: string;
  group: PaletteLibraryGroup;
  colors: LibraryPaletteColor[];
}

export const PALETTE_LIBRARIES: LibraryPalette[] = [
  {
    id: 'lp-chinese-01',
    name: '朱砂 · 石青 · 藤黄',
    description: '山峦秋色',
    group: 'chinese',
    colors: [
      { name: '朱砂', hex: '#FF461F' },
      { name: '石青', hex: '#3F7B9E' },
      { name: '藤黄', hex: '#FFB61E' }
    ]
  },
  {
    id: 'lp-chinese-02',
    name: '胭脂 · 月白 · 墨色 · 银白',
    description: '夜深胭脂',
    group: 'chinese',
    colors: [
      { name: '胭脂', hex: '#9D2933' },
      { name: '月白', hex: '#D6ECF0' },
      { name: '墨色', hex: '#50616D' },
      { name: '银白', hex: '#E9E7EF' }
    ]
  },
  {
    id: 'lp-chinese-03',
    name: '黛绿 · 缟色 · 檀色',
    description: '古木沉香',
    group: 'chinese',
    colors: [
      { name: '黛绿', hex: '#426666' },
      { name: '缟色', hex: '#F2ECDE' },
      { name: '檀色', hex: '#B36D61' }
    ]
  },
  {
    id: 'lp-chinese-04',
    name: '竹青 · 秋香色 · 松花色',
    description: '竹院秋光',
    group: 'chinese',
    colors: [
      { name: '竹青', hex: '#789262' },
      { name: '秋香色', hex: '#D9B611' },
      { name: '松花色', hex: '#BCE672' }
    ]
  },
  {
    id: 'lp-chinese-05',
    name: '靛蓝 · 杏黄 · 紫棠',
    description: '暮云压城',
    group: 'chinese',
    colors: [
      { name: '靛蓝', hex: '#065279' },
      { name: '杏黄', hex: '#FFA631' },
      { name: '紫棠', hex: '#56004F' }
    ]
  },
  {
    id: 'lp-chinese-06',
    name: '石榴红 · 竹青 · 象牙白',
    description: '红衣绿竹',
    group: 'chinese',
    colors: [
      { name: '石榴红', hex: '#F20C00' },
      { name: '竹青', hex: '#789262' },
      { name: '象牙白', hex: '#FFFBF0' }
    ]
  },
  {
    id: 'lp-chinese-07',
    name: '青莲 · 鹅黄 · 水色',
    description: '江南春水',
    group: 'chinese',
    colors: [
      { name: '青莲', hex: '#801DAE' },
      { name: '鹅黄', hex: '#FFF143' },
      { name: '水色', hex: '#88ADA6' }
    ]
  },
  {
    id: 'lp-chinese-08',
    name: '藏青 · 金 · 素色',
    description: '殿宇描金',
    group: 'chinese',
    colors: [
      { name: '藏青', hex: '#2E4E7E' },
      { name: '金', hex: '#F2BE45' },
      { name: '素色', hex: '#E0F0E9' }
    ]
  },
  {
    id: 'lp-chinese-09',
    name: '海棠红 · 松柏绿 · 缃色',
    description: '春日海棠',
    group: 'chinese',
    colors: [
      { name: '海棠红', hex: '#DB5A6B' },
      { name: '松柏绿', hex: '#21A675' },
      { name: '缃色', hex: '#F4C430' }
    ]
  },
  {
    id: 'lp-chinese-10',
    name: '酡颜 · 天青 · 栗色',
    description: '酒暖初雪',
    group: 'chinese',
    colors: [
      { name: '酡颜', hex: '#F29E8E' },
      { name: '天青', hex: '#93C6E0' },
      { name: '栗色', hex: '#60281E' }
    ]
  },
  {
    id: 'lp-chinese-11',
    name: '苍青 · 胡桃 · 鹅黄',
    description: '远山淡影',
    group: 'chinese',
    colors: [
      { name: '苍青', hex: '#7397AB' },
      { name: '胡桃', hex: '#9A7550' },
      { name: '鹅黄', hex: '#FFF143' }
    ]
  },
  {
    id: 'lp-chinese-12',
    name: '赤 · 青碧 · 缟色',
    description: '朱门青瓦',
    group: 'chinese',
    colors: [
      { name: '赤', hex: '#C3272B' },
      { name: '青碧', hex: '#48C0A3' },
      { name: '缟色', hex: '#F2ECDE' }
    ]
  },
  {
    id: 'lp-chinese-13',
    name: '紫棠 · 柳绿 · 蜜色',
    description: '藤花初绽',
    group: 'chinese',
    colors: [
      { name: '紫棠', hex: '#56004F' },
      { name: '柳绿', hex: '#AFDD22' },
      { name: '蜜色', hex: '#E4C084' }
    ]
  },
  {
    id: 'lp-chinese-14',
    name: '铅灰 · 赭石 · 霜色',
    description: '雪后残岩',
    group: 'chinese',
    colors: [
      { name: '铅灰', hex: '#74787C' },
      { name: '赭石', hex: '#9C5333' },
      { name: '霜色', hex: '#E9F1F6' }
    ]
  },
  {
    id: 'lp-chinese-15',
    name: '孔雀蓝 · 琥珀 · 缃色',
    description: '琉璃流光',
    group: 'chinese',
    colors: [
      { name: '孔雀蓝', hex: '#0EB0C9' },
      { name: '琥珀', hex: '#CA6924' },
      { name: '缃色', hex: '#F4C430' }
    ]
  },
  {
    id: 'lp-chinese-16',
    name: '绾色 · 秘色 · 鸭黄',
    description: '旧瓷浅描',
    group: 'chinese',
    colors: [
      { name: '绾色', hex: '#A98175' },
      { name: '秘色', hex: '#7BCFA6' },
      { name: '鸭黄', hex: '#FAFF72' }
    ]
  },
  {
    id: 'lp-chinese-17',
    name: '赫赤 · 靛青 · 银白',
    description: '庙会灯影',
    group: 'chinese',
    colors: [
      { name: '赫赤', hex: '#C91F37' },
      { name: '靛青', hex: '#177CB0' },
      { name: '银白', hex: '#E9E7EF' }
    ]
  },
  {
    id: 'lp-chinese-18',
    name: '苍色 · 檀色 · 秋香色',
    description: '远寺钟声',
    group: 'chinese',
    colors: [
      { name: '苍色', hex: '#75878A' },
      { name: '檀色', hex: '#B36D61' },
      { name: '秋香色', hex: '#D9B611' }
    ]
  },
  {
    id: 'lp-art-01',
    name: '莫奈雾蓝 · 亚麻白 · 莫奈睡莲 · 炭笔黑',
    description: '印象派晨雾',
    group: 'art',
    colors: [
      { name: '莫奈雾蓝', hex: '#A9C3D6' },
      { name: '亚麻白', hex: '#F1EAD9' },
      { name: '莫奈睡莲', hex: '#7FA8C9' },
      { name: '炭笔黑', hex: '#2B2B2B' }
    ]
  },
  {
    id: 'lp-art-02',
    name: '梵高麦田 · 梵高星空 · 梵高鸢尾 · 亚麻白',
    description: '金色麦田与深蓝夜空',
    group: 'art',
    colors: [
      { name: '梵高麦田', hex: '#E3B23C' },
      { name: '梵高星空', hex: '#1B3B6F' },
      { name: '梵高鸢尾', hex: '#5A4A8A' },
      { name: '亚麻白', hex: '#F1EAD9' }
    ]
  },
  {
    id: 'lp-art-03',
    name: '蒙德里安红 · 蒙德里安黄 · 蒙德里安蓝 · 炭笔黑',
    description: '冷抽象构成',
    group: 'art',
    colors: [
      { name: '蒙德里安红', hex: '#C8102E' },
      { name: '蒙德里安黄', hex: '#F2C300' },
      { name: '蒙德里安蓝', hex: '#0033A0' },
      { name: '炭笔黑', hex: '#2B2B2B' }
    ]
  },
  {
    id: 'lp-art-04',
    name: '马蒂斯橙 · 马蒂斯玫红 · 克利暖黄 · 高更棕榈',
    description: '野兽派舞蹈',
    group: 'art',
    colors: [
      { name: '马蒂斯橙', hex: '#E4572E' },
      { name: '马蒂斯玫红', hex: '#D64161' },
      { name: '克利暖黄', hex: '#F0B429' },
      { name: '高更棕榈', hex: '#2F6B4F' }
    ]
  },
  {
    id: 'lp-art-05',
    name: '莫兰迪灰粉 · 莫兰迪雾绿 · 莫兰迪土黄',
    description: '静物低饱和',
    group: 'art',
    colors: [
      { name: '莫兰迪灰粉', hex: '#C9B8B4' },
      { name: '莫兰迪雾绿', hex: '#9EA98F' },
      { name: '莫兰迪土黄', hex: '#C7B08B' }
    ]
  },
  {
    id: 'lp-art-06',
    name: '塞尚赭石 · 塞尚橄榄 · 莫奈雾蓝',
    description: '圣维克多山',
    group: 'art',
    colors: [
      { name: '塞尚赭石', hex: '#A9714B' },
      { name: '塞尚橄榄', hex: '#6B7A3A' },
      { name: '莫奈雾蓝', hex: '#A9C3D6' }
    ]
  },
  {
    id: 'lp-art-07',
    name: '高更日落 · 梵高麦田 · 高更棕榈',
    description: '塔希提黄昏',
    group: 'art',
    colors: [
      { name: '高更日落', hex: '#D2703C' },
      { name: '梵高麦田', hex: '#E3B23C' },
      { name: '高更棕榈', hex: '#2F6B4F' }
    ]
  },
  {
    id: 'lp-art-08',
    name: '德加芭蕾粉 · 雷诺阿暖粉 · 炭笔黑 · 亚麻白',
    description: '舞台灯下',
    group: 'art',
    colors: [
      { name: '德加芭蕾粉', hex: '#E8B7B7' },
      { name: '雷诺阿暖粉', hex: '#F0C9B9' },
      { name: '炭笔黑', hex: '#2B2B2B' },
      { name: '亚麻白', hex: '#F1EAD9' }
    ]
  },
  {
    id: 'lp-art-09',
    name: '米罗红 · 米罗天蓝 · 克利暖黄 · 印象派青',
    description: '梦境符号',
    group: 'art',
    colors: [
      { name: '米罗红', hex: '#D93F3F' },
      { name: '米罗天蓝', hex: '#4FB3D9' },
      { name: '克利暖黄', hex: '#F0B429' },
      { name: '印象派青', hex: '#4E8C8A' }
    ]
  },
  {
    id: 'lp-art-10',
    name: '康定斯基紫 · 康定斯基蓝 · 蒙德里安黄 · 炭笔黑',
    description: '点线面的乐章',
    group: 'art',
    colors: [
      { name: '康定斯基紫', hex: '#6D3F8C' },
      { name: '康定斯基蓝', hex: '#2B6CB0' },
      { name: '蒙德里安黄', hex: '#F2C300' },
      { name: '炭笔黑', hex: '#2B2B2B' }
    ]
  },
  {
    id: 'lp-art-11',
    name: '莫奈睡莲 · 印象派青 · 莫奈雾蓝 · 德加芭蕾粉',
    description: '睡莲池畔',
    group: 'art',
    colors: [
      { name: '莫奈睡莲', hex: '#7FA8C9' },
      { name: '印象派青', hex: '#4E8C8A' },
      { name: '莫奈雾蓝', hex: '#A9C3D6' },
      { name: '德加芭蕾粉', hex: '#E8B7B7' }
    ]
  },
  {
    id: 'lp-art-12',
    name: '克利砖红 · 克利暖黄 · 塞尚赭石 · 亚麻白',
    description: '砖墙与窗',
    group: 'art',
    colors: [
      { name: '克利砖红', hex: '#A23B2C' },
      { name: '克利暖黄', hex: '#F0B429' },
      { name: '塞尚赭石', hex: '#A9714B' },
      { name: '亚麻白', hex: '#F1EAD9' }
    ]
  },
  {
    id: 'lp-art-13',
    name: '抽象赭红 · 莫兰迪土黄 · 炭笔黑 · 亚麻白',
    description: '温暖的抽象',
    group: 'art',
    colors: [
      { name: '抽象赭红', hex: '#8E4A42' },
      { name: '莫兰迪土黄', hex: '#C7B08B' },
      { name: '炭笔黑', hex: '#2B2B2B' },
      { name: '亚麻白', hex: '#F1EAD9' }
    ]
  },
  {
    id: 'lp-macaron-01',
    name: '樱花苏打 · 云纺粉 · 薄雾灰粉',
    description: '春日橱窗，粉白相间',
    group: 'macaron',
    colors: [
      { name: '樱花苏打', hex: '#F8D3D8' },
      { name: '云纺粉', hex: '#FBE9EC' },
      { name: '薄雾灰粉', hex: '#D9C2C6' }
    ]
  },
  {
    id: 'lp-macaron-02',
    name: '香草莓果 · 覆盆子冻 · 奶油曲奇',
    description: '下午茶盘，莓果配饼干',
    group: 'macaron',
    colors: [
      { name: '香草莓果', hex: '#E98EA8' },
      { name: '覆盆子冻', hex: '#D4657F' },
      { name: '奶油曲奇', hex: '#F6E2C4' }
    ]
  },
  {
    id: 'lp-macaron-03',
    name: '薄荷奶霜 · 青提冻 · 白瓷绿',
    description: '清凉甜点，薄荷与青提',
    group: 'macaron',
    colors: [
      { name: '薄荷奶霜', hex: '#B4E3CE' },
      { name: '青提冻', hex: '#A9D8A0' },
      { name: '白瓷绿', hex: '#EAF4EC' }
    ]
  },
  {
    id: 'lp-macaron-04',
    name: '薰衣草雾 · 紫罗兰糖霜 · 灰紫绒',
    description: '花房午后，紫调柔光',
    group: 'macaron',
    colors: [
      { name: '薰衣草雾', hex: '#CBBEDC' },
      { name: '紫罗兰糖霜', hex: '#E3D7EE' },
      { name: '灰紫绒', hex: '#A497B4' }
    ]
  },
  {
    id: 'lp-macaron-05',
    name: '蓝莓奶酪 · 婴儿蓝 · 云白',
    description: '清晨甜品台，奶蓝与纯白',
    group: 'macaron',
    colors: [
      { name: '蓝莓奶酪', hex: '#AFC5E3' },
      { name: '婴儿蓝', hex: '#D3E2F2' },
      { name: '云白', hex: '#F7FAFC' }
    ]
  },
  {
    id: 'lp-macaron-06',
    name: '焦糖布丁 · 杏仁糖 · 肉桂奶',
    description: '烤箱余香，暖调甜点',
    group: 'macaron',
    colors: [
      { name: '焦糖布丁', hex: '#E5B676' },
      { name: '杏仁糖', hex: '#F2DCBC' },
      { name: '肉桂奶', hex: '#C99F72' }
    ]
  },
  {
    id: 'lp-macaron-07',
    name: '蜜瓜冰沙 · 柠檬奶霜 · 青柠皮',
    description: '夏日冰饮，清绿微酸',
    group: 'macaron',
    colors: [
      { name: '蜜瓜冰沙', hex: '#CBE7A8' },
      { name: '柠檬奶霜', hex: '#F5F0B8' },
      { name: '青柠皮', hex: '#9FCF7E' }
    ]
  },
  {
    id: 'lp-macaron-08',
    name: '蜜桃气泡 · 珊瑚奶昔 · 杏子酱',
    description: '果味气泡水，暖粉透亮',
    group: 'macaron',
    colors: [
      { name: '蜜桃气泡', hex: '#F6C4AC' },
      { name: '珊瑚奶昔', hex: '#F3A79C' },
      { name: '杏子酱', hex: '#E8B08E' }
    ]
  },
  {
    id: 'lp-macaron-09',
    name: '棉花糖白 · 粉雾蓝 · 奶紫 · 糖纸银',
    description: '云层之上，轻飘的一层雾',
    group: 'macaron',
    colors: [
      { name: '棉花糖白', hex: '#FBF5F6' },
      { name: '粉雾蓝', hex: '#C6D6E8' },
      { name: '奶紫', hex: '#DCCDE6' },
      { name: '糖纸银', hex: '#DCDCE2' }
    ]
  },
  {
    id: 'lp-macaron-10',
    name: '豆沙团子 · 抹茶奶冻 · 芝麻灰 · 米团白',
    description: '和风点心，豆沙与米香',
    group: 'macaron',
    colors: [
      { name: '豆沙团子', hex: '#E0B7B0' },
      { name: '抹茶奶冻', hex: '#BFD6A6' },
      { name: '芝麻灰', hex: '#B6B2AE' },
      { name: '米团白', hex: '#F3EDE6' }
    ]
  },
  {
    id: 'lp-marker-01',
    name: '荧光笔黄 · 电光橙 · 炭黑笔尖',
    description: '荧光批注，一眼抓住重点',
    group: 'marker',
    colors: [
      { name: '荧光笔黄', hex: '#EFFF3D' },
      { name: '电光橙', hex: '#FF7A1A' },
      { name: '炭黑笔尖', hex: '#1F2124' }
    ]
  },
  {
    id: 'lp-marker-02',
    name: '番茄信号 · 正红封条 · 米白纸',
    description: '警示便签，红白对比强烈',
    group: 'marker',
    colors: [
      { name: '番茄信号', hex: '#E23A2E' },
      { name: '正红封条', hex: '#C2101E' },
      { name: '米白纸', hex: '#F6F1E7' }
    ]
  },
  {
    id: 'lp-marker-03',
    name: '玫粉马克 · 紫罗兰笔 · 深莓线',
    description: '海报标题，粉紫撞深色边线',
    group: 'marker',
    colors: [
      { name: '玫粉马克', hex: '#F0509B' },
      { name: '紫罗兰笔', hex: '#8C4BC9' },
      { name: '深莓线', hex: '#5B1A47' }
    ]
  },
  {
    id: 'lp-marker-04',
    name: '靛蓝线条 · 湖蓝渐层 · 冰蓝高光',
    description: '速写水色，蓝调分层过渡',
    group: 'marker',
    colors: [
      { name: '靛蓝线条', hex: '#1B54C8' },
      { name: '湖蓝渐层', hex: '#0FA3C4' },
      { name: '冰蓝高光', hex: '#BFE9F5' }
    ]
  },
  {
    id: 'lp-marker-05',
    name: '松石笔 · 薄荷荧光 · 深松针',
    description: '清爽标记，绿意层层收暗',
    group: 'marker',
    colors: [
      { name: '松石笔', hex: '#00B39B' },
      { name: '薄荷荧光', hex: '#63F5B0' },
      { name: '深松针', hex: '#175247' }
    ]
  },
  {
    id: 'lp-marker-06',
    name: '青柠高亮 · 草绿笔 · 橄榄暗部',
    description: '笔记重点，亮绿压橄榄',
    group: 'marker',
    colors: [
      { name: '青柠高亮', hex: '#B4F03A' },
      { name: '草绿笔', hex: '#4E9F2B' },
      { name: '橄榄暗部', hex: '#4A5A2B' }
    ]
  },
  {
    id: 'lp-marker-07',
    name: '亮橘涂鸦 · 焦糖笔 · 咖啡阴影',
    description: '街头涂鸦，暖棕收边',
    group: 'marker',
    colors: [
      { name: '亮橘涂鸦', hex: '#FF9F1A' },
      { name: '焦糖笔', hex: '#C0702A' },
      { name: '咖啡阴影', hex: '#4E3325' }
    ]
  },
  {
    id: 'lp-marker-08',
    name: '银灰扫线 · 冷灰过渡 · 石墨黑',
    description: '线稿阴影，中性灰阶',
    group: 'marker',
    colors: [
      { name: '银灰扫线', hex: '#C6CBD1' },
      { name: '冷灰过渡', hex: '#7C8794' },
      { name: '石墨黑', hex: '#2A2E33' }
    ]
  },
  {
    id: 'lp-marker-09',
    name: '铬黄强调 · 琥珀加深 · 米色底',
    description: '暖色标注，黄褐压底',
    group: 'marker',
    colors: [
      { name: '铬黄强调', hex: '#F7C518' },
      { name: '琥珀加深', hex: '#E08A0B' },
      { name: '米色底', hex: '#F4E7CB' }
    ]
  },
  {
    id: 'lp-marker-10',
    name: '霓虹粉 · 电光青 · 紫爆',
    description: '赛博涂色，三色同时发光',
    group: 'marker',
    colors: [
      { name: '霓虹粉', hex: '#FF4FD8' },
      { name: '电光青', hex: '#38F5E3' },
      { name: '紫爆', hex: '#7A2BF0' }
    ]
  },
  {
    id: 'lp-morandi-01',
    name: '雾霭米 · 灰豆沙 · 淡墨灰',
    description: '静物台，米灰铺底',
    group: 'morandi',
    colors: [
      { name: '雾霭米', hex: '#DCD3C9' },
      { name: '灰豆沙', hex: '#C4ABA4' },
      { name: '淡墨灰', hex: '#9C9A96' }
    ]
  },
  {
    id: 'lp-morandi-02',
    name: '灰绿陶 · 苔绒绿 · 石粉白',
    description: '陶罐与苔，低饱和绿',
    group: 'morandi',
    colors: [
      { name: '灰绿陶', hex: '#A9B5A0' },
      { name: '苔绒绿', hex: '#7F8D7C' },
      { name: '石粉白', hex: '#E7E2D9' }
    ]
  },
  {
    id: 'lp-morandi-03',
    name: '灰蓝釉 · 雾蓝灰 · 烟青',
    description: '清晨海雾，蓝灰渐隐',
    group: 'morandi',
    colors: [
      { name: '灰蓝釉', hex: '#9BAAB8' },
      { name: '雾蓝灰', hex: '#C2CCD4' },
      { name: '烟青', hex: '#6F7E89' }
    ]
  },
  {
    id: 'lp-morandi-04',
    name: '灰紫呢 · 藕荷雾 · 浅灰紫',
    description: '绒布一角，紫调沉静',
    group: 'morandi',
    colors: [
      { name: '灰紫呢', hex: '#A79BB6' },
      { name: '藕荷雾', hex: '#C9BFD2' },
      { name: '浅灰紫', hex: '#8C8394' }
    ]
  },
  {
    id: 'lp-morandi-05',
    name: '暖褐陶 · 胡桃灰 · 亚麻褐',
    description: '木器与亚麻，暖褐降调',
    group: 'morandi',
    colors: [
      { name: '暖褐陶', hex: '#A9846A' },
      { name: '胡桃灰', hex: '#8A6E58' },
      { name: '亚麻褐', hex: '#D5C3AE' }
    ]
  },
  {
    id: 'lp-morandi-06',
    name: '灰粉墙 · 石灰粉 · 淡赭',
    description: '旧墙光，粉灰斑驳',
    group: 'morandi',
    colors: [
      { name: '灰粉墙', hex: '#CDB4B0' },
      { name: '石灰粉', hex: '#E2D3CE' },
      { name: '淡赭', hex: '#B79C90' }
    ]
  },
  {
    id: 'lp-morandi-07',
    name: '灰杏黄 · 麦秸色 · 灰卡其布',
    description: '干花与麦秸，土黄柔化',
    group: 'morandi',
    colors: [
      { name: '灰杏黄', hex: '#D8C79A' },
      { name: '麦秸色', hex: '#C0AE86' },
      { name: '灰卡其布', hex: '#9C9378' }
    ]
  },
  {
    id: 'lp-morandi-08',
    name: '冷灰石 · 石墨灰 · 奶白雾',
    description: '山石水气，中性灰过渡',
    group: 'morandi',
    colors: [
      { name: '冷灰石', hex: '#8E9296' },
      { name: '石墨灰', hex: '#5F6368' },
      { name: '奶白雾', hex: '#EDEAE4' }
    ]
  },
  {
    id: 'lp-retro-01',
    name: '锈红 · 芥末黄漆 · 墨绿',
    description: '七十年代沙发，暗沉三色',
    group: 'retro',
    colors: [
      { name: '锈红', hex: '#A6402A' },
      { name: '芥末黄漆', hex: '#C8A03C' },
      { name: '墨绿', hex: '#3A5A40' }
    ]
  },
  {
    id: 'lp-retro-02',
    name: '砖茶色 · 奶油纸 · 焦棕',
    description: '旧报纸，泛黄纸面',
    group: 'retro',
    colors: [
      { name: '砖茶色', hex: '#8B5A3C' },
      { name: '奶油纸', hex: '#E8DCC0' },
      { name: '焦棕', hex: '#5A3A28' }
    ]
  },
  {
    id: 'lp-retro-03',
    name: '铝合金银 · 复古青 · 芥绿',
    description: '老冰箱，金属配件配色',
    group: 'retro',
    colors: [
      { name: '铝合金银', hex: '#B8BDBC' },
      { name: '复古青', hex: '#4E8C8A' },
      { name: '芥绿', hex: '#8FA44E' }
    ]
  },
  {
    id: 'lp-retro-04',
    name: '橘黄车漆 · 落日红 · 旧蓝漆',
    description: '公路旅行，车身与天空',
    group: 'retro',
    colors: [
      { name: '橘黄车漆', hex: '#E2A33C' },
      { name: '落日红', hex: '#C75238' },
      { name: '旧蓝漆', hex: '#37566B' }
    ]
  },
  {
    id: 'lp-retro-05',
    name: '酒红绒 · 暗金 · 烟灰',
    description: '剧场座椅，暗红配旧金',
    group: 'retro',
    colors: [
      { name: '酒红绒', hex: '#7A2531' },
      { name: '暗金', hex: '#B08A47' },
      { name: '烟灰', hex: '#6B6660' }
    ]
  },
  {
    id: 'lp-retro-06',
    name: '薄荷瓷 · 粉桃壁 · 双色瓷砖白',
    description: '浴室瓷砖，粉绿对半',
    group: 'retro',
    colors: [
      { name: '薄荷瓷', hex: '#9FC9C2' },
      { name: '粉桃壁', hex: '#E3AFA8' },
      { name: '双色瓷砖白', hex: '#F2E5DA' }
    ]
  },
  {
    id: 'lp-retro-07',
    name: '紫褐胶木 · 铜边 · 米壳',
    description: '老式收音机，胶木与铜',
    group: 'retro',
    colors: [
      { name: '紫褐胶木', hex: '#6E4A55' },
      { name: '铜边', hex: '#A8794A' },
      { name: '米壳', hex: '#E4D9C4' }
    ]
  },
  {
    id: 'lp-retro-08',
    name: '森林绿漆 · 白灰墙 · 橙木地板',
    description: '旧公寓，绿漆与木地板',
    group: 'retro',
    colors: [
      { name: '森林绿漆', hex: '#2E4C3E' },
      { name: '白灰墙', hex: '#C9C6BE' },
      { name: '橙木地板', hex: '#C07B45' }
    ]
  },
  {
    id: 'lp-neon-01',
    name: '霓虹洋红 · 电紫 · 深夜黑',
    description: '街头霓虹，夜色里的灯牌',
    group: 'neon',
    colors: [
      { name: '霓虹洋红', hex: '#FF2E9A' },
      { name: '电紫', hex: '#8A2BE2' },
      { name: '深夜黑', hex: '#0B0B10' }
    ]
  },
  {
    id: 'lp-neon-02',
    name: '电子青 · 信号绿 · 深海军蓝',
    description: '赛博数据流，冷光打底',
    group: 'neon',
    colors: [
      { name: '电子青', hex: '#16F5E8' },
      { name: '信号绿', hex: '#7CFF3E' },
      { name: '深海军蓝', hex: '#071A33' }
    ]
  },
  {
    id: 'lp-neon-03',
    name: '热粉灯管 · 橙红警灯 · 暗灰底',
    description: '夜市招牌，暖光刺眼',
    group: 'neon',
    colors: [
      { name: '热粉灯管', hex: '#FF4FBF' },
      { name: '橙红警灯', hex: '#FF5A2B' },
      { name: '暗灰底', hex: '#16161A' }
    ]
  },
  {
    id: 'lp-neon-04',
    name: '蓝紫激光 · 冰蓝光 · 墨蓝底',
    description: '俱乐部激光，冷紫穿场',
    group: 'neon',
    colors: [
      { name: '蓝紫激光', hex: '#4B6BFF' },
      { name: '冰蓝光', hex: '#9FE8FF' },
      { name: '墨蓝底', hex: '#0A0F26' }
    ]
  },
  {
    id: 'lp-neon-05',
    name: '柠檬电光 · 高亮黄绿 · 黑底',
    description: '警示反光，黄绿最刺眼',
    group: 'neon',
    colors: [
      { name: '柠檬电光', hex: '#F5FF1A' },
      { name: '高亮黄绿', hex: '#A6FF00' },
      { name: '黑底', hex: '#0D0D0D' }
    ]
  },
  {
    id: 'lp-neon-06',
    name: '橙粉渐闪 · 玫红闪灯 · 紫黑底',
    description: '落日快闪，暖光渐层',
    group: 'neon',
    colors: [
      { name: '橙粉渐闪', hex: '#FF7A5C' },
      { name: '玫红闪灯', hex: '#FF2D6F' },
      { name: '紫黑底', hex: '#1B0A1F' }
    ]
  },
  {
    id: 'lp-neon-07',
    name: '薄荷灯管 · 青蓝光 · 深青底',
    description: '冷调橱窗，薄荷青蓝',
    group: 'neon',
    colors: [
      { name: '薄荷灯管', hex: '#5CFFD0' },
      { name: '青蓝光', hex: '#24B5FF' },
      { name: '深青底', hex: '#04201F' }
    ]
  },
  {
    id: 'lp-neon-08',
    name: '紫粉灯箱 · 白闪光 · 灯箱黑',
    description: '广告灯箱，粉光压黑',
    group: 'neon',
    colors: [
      { name: '紫粉灯箱', hex: '#D65BFF' },
      { name: '白闪光', hex: '#FFF6FF' },
      { name: '灯箱黑', hex: '#1A1A1F' }
    ]
  },
  {
    id: 'lp-earth-01',
    name: '麦田金 · 泥土褐 · 枯草绿',
    description: '秋收田埂，金黄与土褐',
    group: 'earth',
    colors: [
      { name: '麦田金', hex: '#D8B45A' },
      { name: '泥土褐', hex: '#8A6A45' },
      { name: '枯草绿', hex: '#8E9457' }
    ]
  },
  {
    id: 'lp-earth-02',
    name: '岩石灰 · 苔原绿 · 雾白',
    description: '高山苔原，灰绿霜感',
    group: 'earth',
    colors: [
      { name: '岩石灰', hex: '#8C8C86' },
      { name: '苔原绿', hex: '#5F7A5C' },
      { name: '雾白', hex: '#E6E9E2' }
    ]
  },
  {
    id: 'lp-earth-03',
    name: '沙丘米 · 赭土 · 落日橙',
    description: '沙漠黄昏，沙色与夕照',
    group: 'earth',
    colors: [
      { name: '沙丘米', hex: '#E3CFA4' },
      { name: '赭土', hex: '#B9713B' },
      { name: '落日橙', hex: '#D98E4A' }
    ]
  },
  {
    id: 'lp-earth-04',
    name: '雨林深绿 · 藤蔓青 · 湿土褐',
    description: '热带雨林，湿润暗绿',
    group: 'earth',
    colors: [
      { name: '雨林深绿', hex: '#1F4A38' },
      { name: '藤蔓青', hex: '#4C7E5E' },
      { name: '湿土褐', hex: '#4A3A2C' }
    ]
  },
  {
    id: 'lp-earth-05',
    name: '芦苇黄 · 水灰蓝 · 浅滩沙',
    description: '湖畔清晨，芦苇映水',
    group: 'earth',
    colors: [
      { name: '芦苇黄', hex: '#C2B48A' },
      { name: '水灰蓝', hex: '#8CA3A8' },
      { name: '浅滩沙', hex: '#DDD3BC' }
    ]
  },
  {
    id: 'lp-earth-06',
    name: '火山岩 · 岩浆红 · 灰烟',
    description: '火山地貌，岩黑与熔红',
    group: 'earth',
    colors: [
      { name: '火山岩', hex: '#3B3330' },
      { name: '岩浆红', hex: '#C9452C' },
      { name: '灰烟', hex: '#9C9490' }
    ]
  },
  {
    id: 'lp-earth-07',
    name: '腐叶褐 · 松针绿 · 树皮棕',
    description: '林下泥土，落叶与树皮',
    group: 'earth',
    colors: [
      { name: '腐叶褐', hex: '#5A4A34' },
      { name: '松针绿', hex: '#33452F' },
      { name: '树皮棕', hex: '#7A5F45' }
    ]
  },
  {
    id: 'lp-earth-08',
    name: '雪线白 · 冰岩灰 · 极地蓝',
    description: '雪线之上，冷白与冰蓝',
    group: 'earth',
    colors: [
      { name: '雪线白', hex: '#F4F6F7' },
      { name: '冰岩灰', hex: '#B5BFCA' },
      { name: '极地蓝', hex: '#4C6A83' }
    ]
  },
  {
    id: 'lp-pop-01',
    name: '漫画红 · 招贴柠檬 · 钴蓝',
    description: '漫画分格，三原色开场',
    group: 'pop',
    colors: [
      { name: '漫画红', hex: '#E8202A' },
      { name: '招贴柠檬', hex: '#FFD400' },
      { name: '钴蓝', hex: '#0057B8' }
    ]
  },
  {
    id: 'lp-pop-02',
    name: '泡泡糖粉 · 网点青 · 漫画黑',
    description: '漫画网点，甜酷撞色',
    group: 'pop',
    colors: [
      { name: '泡泡糖粉', hex: '#FF5BB5' },
      { name: '网点青', hex: '#00E5FF' },
      { name: '漫画黑', hex: '#101010' }
    ]
  },
  {
    id: 'lp-pop-03',
    name: '油印黄 · 桔橙 · 品红油墨',
    description: '招贴海报，油墨叠印',
    group: 'pop',
    colors: [
      { name: '油印黄', hex: '#FFE81A' },
      { name: '桔橙', hex: '#FF7A00' },
      { name: '品红油墨', hex: '#E8115C' }
    ]
  },
  {
    id: 'lp-pop-04',
    name: '薄荷青 · 亮紫 · 白描边',
    description: '波普插画，亮色加粗描边',
    group: 'pop',
    colors: [
      { name: '薄荷青', hex: '#35E0C2' },
      { name: '亮紫', hex: '#8B2BE2' },
      { name: '白描边', hex: '#FFFFFF' }
    ]
  },
  {
    id: 'lp-pop-05',
    name: '罐头红 · 天蓝漆 · 奶油黄纸',
    description: '罐头标签，红蓝黄三块',
    group: 'pop',
    colors: [
      { name: '罐头红', hex: '#F03B2A' },
      { name: '天蓝漆', hex: '#2DA8E0' },
      { name: '奶油黄纸', hex: '#FFE9A8' }
    ]
  },
  {
    id: 'lp-pop-06',
    name: '夜店青柠 · 玫红传单 · 深蓝黑',
    description: '夜店传单，青柠配玫红',
    group: 'pop',
    colors: [
      { name: '夜店青柠', hex: '#9BE81E' },
      { name: '玫红传单', hex: '#FF2E86' },
      { name: '深蓝黑', hex: '#131A2E' }
    ]
  },
  {
    id: 'lp-cream-01',
    name: '奶油乳白 · 蜂蜜黄 · 焦糖边',
    description: '烘焙橱窗，奶白配焦糖',
    group: 'cream',
    colors: [
      { name: '奶油乳白', hex: '#FFF6E3' },
      { name: '蜂蜜黄', hex: '#F3D37A' },
      { name: '焦糖边', hex: '#C68B4A' }
    ]
  },
  {
    id: 'lp-cream-02',
    name: '香草奶霜 · 淡糖粉 · 可可雾',
    description: '甜品盒子，柔棕收底',
    group: 'cream',
    colors: [
      { name: '香草奶霜', hex: '#F9EFD8' },
      { name: '淡糖粉', hex: '#EFE3CE' },
      { name: '可可雾', hex: '#A9856B' }
    ]
  },
  {
    id: 'lp-cream-03',
    name: '炼乳白 · 桃奶油 · 玫瑰奶霜',
    description: '奶昔杯，桃粉顺滑',
    group: 'cream',
    colors: [
      { name: '炼乳白', hex: '#FDF4EC' },
      { name: '桃奶油', hex: '#F6D0BC' },
      { name: '玫瑰奶霜', hex: '#E3A6A0' }
    ]
  },
  {
    id: 'lp-cream-04',
    name: '抹茶奶油 · 淡青奶 · 奶绿',
    description: '茶饮杯，抹茶与奶分层',
    group: 'cream',
    colors: [
      { name: '抹茶奶油', hex: '#DCE8C2' },
      { name: '淡青奶', hex: '#C9DDCF' },
      { name: '奶绿', hex: '#A8C79C' }
    ]
  },
  {
    id: 'lp-cream-05',
    name: '黄油奶霜 · 燕麦奶 · 麦色',
    description: '早餐桌，黄油与燕麦',
    group: 'cream',
    colors: [
      { name: '黄油奶霜', hex: '#F7E2B0' },
      { name: '燕麦奶', hex: '#E7D3B1' },
      { name: '麦色', hex: '#C8A97B' }
    ]
  },
  {
    id: 'lp-cream-06',
    name: '椰奶白 · 杏仁霜 · 焦糖棕',
    description: '椰香蛋糕，白与浅棕',
    group: 'cream',
    colors: [
      { name: '椰奶白', hex: '#FBF6EF' },
      { name: '杏仁霜', hex: '#EDDCC4' },
      { name: '焦糖棕', hex: '#B98A62' }
    ]
  }
];

export const PALETTE_LIBRARY_GROUPS: Array<{ id: PaletteLibraryGroup; name: string }> = [
  { id: 'chinese', name: '中国色配色' },
  { id: 'macaron', name: '马卡龙配色' },
  { id: 'marker', name: '马克笔配色' },
  { id: 'art', name: '艺术配色' },
  { id: 'morandi', name: '莫兰迪配色' },
  { id: 'retro', name: '复古配色' },
  { id: 'neon', name: '霓虹配色' },
  { id: 'earth', name: '自然配色' },
  { id: 'pop', name: '波普配色' },
  { id: 'cream', name: '奶油配色' }
];