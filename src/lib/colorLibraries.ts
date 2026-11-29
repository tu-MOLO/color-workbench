export type SwatchLibraryId =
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

export interface NamedColor {
  name: string;
  hex: string;
  family?: string;
}

export interface SwatchLibrary {
  id: SwatchLibraryId;
  name: string;
  description: string;
  colors: NamedColor[];
}

const CHINESE_COLORS: NamedColor[] = [
  // 红
  { name: '朱砂', hex: '#FF461F', family: '红' },
  { name: '妃色', hex: '#ED5736', family: '红' },
  { name: '品红', hex: '#F00056', family: '红' },
  { name: '桃红', hex: '#F47983', family: '红' },
  { name: '海棠红', hex: '#DB5A6B', family: '红' },
  { name: '石榴红', hex: '#F20C00', family: '红' },
  { name: '樱桃色', hex: '#C93756', family: '红' },
  { name: '银红', hex: '#F05654', family: '红' },
  { name: '大红', hex: '#FF2121', family: '红' },
  { name: '绯红', hex: '#C83C23', family: '红' },
  { name: '胭脂', hex: '#9D2933', family: '红' },
  { name: '朱红', hex: '#FF4C00', family: '红' },
  { name: '丹', hex: '#FF4E20', family: '红' },
  { name: '彤', hex: '#F35336', family: '红' },
  { name: '茜色', hex: '#CB3A56', family: '红' },
  { name: '火红', hex: '#FF2D51', family: '红' },
  { name: '赫赤', hex: '#C91F37', family: '红' },
  { name: '嫣红', hex: '#EF7A82', family: '红' },
  { name: '洋红', hex: '#FF0097', family: '红' },
  { name: '赤', hex: '#C3272B', family: '红' },
  { name: '殷红', hex: '#BE002F', family: '红' },
  { name: '酡红', hex: '#DC3023', family: '红' },
  { name: '酡颜', hex: '#F29E8E', family: '红' },
  { name: '枣红', hex: '#C32136', family: '红' },
  // 橙黄
  { name: '橘红', hex: '#FF7500', family: '橙黄' },
  { name: '橘黄', hex: '#FF8936', family: '橙黄' },
  { name: '橙黄', hex: '#FFA400', family: '橙黄' },
  { name: '杏黄', hex: '#FFA631', family: '橙黄' },
  { name: '杏红', hex: '#FF8C31', family: '橙黄' },
  { name: '橙', hex: '#FA8C35', family: '橙黄' },
  { name: '藤黄', hex: '#FFB61E', family: '橙黄' },
  { name: '秋香色', hex: '#D9B611', family: '橙黄' },
  { name: '鹅黄', hex: '#FFF143', family: '橙黄' },
  { name: '鸭黄', hex: '#FAFF72', family: '橙黄' },
  { name: '樱草色', hex: '#EAFF56', family: '橙黄' },
  { name: '明黄', hex: '#FFFC73', family: '橙黄' },
  { name: '棕黄', hex: '#AE7000', family: '橙黄' },
  { name: '琥珀', hex: '#CA6924', family: '橙黄' },
  { name: '蜜色', hex: '#E4C084', family: '橙黄' },
  { name: '土黄', hex: '#C9A227', family: '橙黄' },
  { name: '姜黄', hex: '#FFC773', family: '橙黄' },
  { name: '金', hex: '#F2BE45', family: '橙黄' },
  { name: '缃色', hex: '#F4C430', family: '橙黄' },
  // 绿
  { name: '嫩绿', hex: '#BDDD22', family: '绿' },
  { name: '柳绿', hex: '#AFDD22', family: '绿' },
  { name: '葱绿', hex: '#9ED900', family: '绿' },
  { name: '豆绿', hex: '#9ED048', family: '绿' },
  { name: '松花色', hex: '#BCE672', family: '绿' },
  { name: '松柏绿', hex: '#21A675', family: '绿' },
  { name: '青葱', hex: '#0AA344', family: '绿' },
  { name: '石绿', hex: '#16A951', family: '绿' },
  { name: '竹青', hex: '#789262', family: '绿' },
  { name: '碧色', hex: '#1BD1A5', family: '绿' },
  { name: '缥碧', hex: '#3DE1AD', family: '绿' },
  { name: '青碧', hex: '#48C0A3', family: '绿' },
  { name: '秘色', hex: '#7BCFA6', family: '绿' },
  { name: '铜绿', hex: '#549688', family: '绿' },
  { name: '苍绿', hex: '#6A8F6E', family: '绿' },
  { name: '荷叶绿', hex: '#4C8C4A', family: '绿' },
  { name: '草绿', hex: '#65A63B', family: '绿' },
  { name: '黛绿', hex: '#426666', family: '绿' },
  { name: '翡翠', hex: '#2FC8A1', family: '绿' },
  // 青蓝
  { name: '青色', hex: '#00E09E', family: '青蓝' },
  { name: '天青', hex: '#93C6E0', family: '青蓝' },
  { name: '石青', hex: '#3F7B9E', family: '青蓝' },
  { name: '花青', hex: '#2E5C8A', family: '青蓝' },
  { name: '靛青', hex: '#177CB0', family: '青蓝' },
  { name: '靛蓝', hex: '#065279', family: '青蓝' },
  { name: '藏青', hex: '#2E4E7E', family: '青蓝' },
  { name: '宝蓝', hex: '#4B5CC4', family: '青蓝' },
  { name: '湖蓝', hex: '#30DFF3', family: '青蓝' },
  { name: '群青', hex: '#4C8DAE', family: '青蓝' },
  { name: '蓝', hex: '#44CEF6', family: '青蓝' },
  { name: '蔚蓝', hex: '#70F3FF', family: '青蓝' },
  { name: '天蓝', hex: '#66CCFF', family: '青蓝' },
  { name: '孔雀蓝', hex: '#0EB0C9', family: '青蓝' },
  { name: '碧蓝', hex: '#3EEDE7', family: '青蓝' },
  { name: '苍青', hex: '#7397AB', family: '青蓝' },
  { name: '水色', hex: '#88ADA6', family: '青蓝' },
  { name: '青灰', hex: '#7C9BA0', family: '青蓝' },
  { name: '螺子黛', hex: '#3F4A56', family: '青蓝' },
  { name: '海蓝', hex: '#2E6DA4', family: '青蓝' },
  // 紫
  { name: '紫', hex: '#8D4BBB', family: '紫' },
  { name: '紫棠', hex: '#56004F', family: '紫' },
  { name: '青莲', hex: '#801DAE', family: '紫' },
  { name: '酱紫', hex: '#815476', family: '紫' },
  { name: '紫丁香', hex: '#CCA4E3', family: '紫' },
  { name: '雪青', hex: '#B0A4E3', family: '紫' },
  { name: '藕荷', hex: '#E4C6D0', family: '紫' },
  { name: '紫苑', hex: '#757CBB', family: '紫' },
  { name: '紫藤', hex: '#8B7BB8', family: '紫' },
  { name: '紫水晶', hex: '#A97CC4', family: '紫' },
  { name: '淡紫', hex: '#D6C6E1', family: '紫' },
  { name: '紫灰', hex: '#A48FB8', family: '紫' },
  // 褐
  { name: '褐色', hex: '#6E4B3A', family: '褐' },
  { name: '棕', hex: '#B25D25', family: '褐' },
  { name: '栗色', hex: '#60281E', family: '褐' },
  { name: '咖啡', hex: '#755C48', family: '褐' },
  { name: '驼色', hex: '#A88462', family: '褐' },
  { name: '赭石', hex: '#9C5333', family: '褐' },
  { name: '赭色', hex: '#955539', family: '褐' },
  { name: '酱色', hex: '#4A312F', family: '褐' },
  { name: '茶色', hex: '#B35C44', family: '褐' },
  { name: '棕褐', hex: '#6E511E', family: '褐' },
  { name: '胡桃', hex: '#9A7550', family: '褐' },
  { name: '绾色', hex: '#A98175', family: '褐' },
  { name: '檀色', hex: '#B36D61', family: '褐' },
  { name: '深棕', hex: '#5B3A29', family: '褐' },
  // 黑白
  { name: '黑', hex: '#000000', family: '黑白' },
  { name: '乌黑', hex: '#1E1E1E', family: '黑白' },
  { name: '墨色', hex: '#50616D', family: '黑白' },
  { name: '玄青', hex: '#3D3B4F', family: '黑白' },
  { name: '鸦青', hex: '#2F3943', family: '黑白' },
  { name: '白', hex: '#FFFFFF', family: '黑白' },
  { name: '象牙白', hex: '#FFFBF0', family: '黑白' },
  { name: '月白', hex: '#D6ECF0', family: '黑白' },
  { name: '缟色', hex: '#F2ECDE', family: '黑白' },
  { name: '素色', hex: '#E0F0E9', family: '黑白' },
  { name: '银白', hex: '#E9E7EF', family: '黑白' },
  { name: '霜色', hex: '#E9F1F6', family: '黑白' },
  { name: '灰色', hex: '#808080', family: '黑白' },
  { name: '苍色', hex: '#75878A', family: '黑白' },
  { name: '铅灰', hex: '#74787C', family: '黑白' }
];

const MACARON_COLORS: NamedColor[] = [
  { name: '樱花粉', hex: '#F7C5CC' },
  { name: '蜜桃粉', hex: '#FAD2C7' },
  { name: '玫瑰粉', hex: '#EFB3C4' },
  { name: '覆盆子', hex: '#E58FA6' },
  { name: '薰衣草', hex: '#CDB4DB' },
  { name: '葡萄紫', hex: '#C4A7CC' },
  { name: '蓝莓', hex: '#A2C2E8' },
  { name: '天空蓝', hex: '#B3D9F2' },
  { name: '薄荷', hex: '#A8E6CF' },
  { name: '抹茶', hex: '#C3E88D' },
  { name: '开心果', hex: '#BEE3A6' },
  { name: '青柠', hex: '#D4E79B' },
  { name: '柠檬黄', hex: '#FFF3B0' },
  { name: '奶油黄', hex: '#FBE7A1' },
  { name: '焦糖', hex: '#E0A96D' },
  { name: '杏仁', hex: '#F3D9B1' },
  { name: '蜜瓜橙', hex: '#FFC49B' },
  { name: '桃子橙', hex: '#F8A97D' },
  { name: '玫瑰金', hex: '#E8B4B8' },
  { name: '奶油白', hex: '#FFF8E7' },
  { name: '云朵白', hex: '#F5F7FA' },
  { name: '浅灰蓝', hex: '#CBD5E1' },
  { name: '蝶豆花', hex: '#9FB8D9' },
  { name: '豆沙粉', hex: '#D8A7A0' }
];

const MARKER_COLORS: NamedColor[] = [
  { name: '荧光黄', hex: '#F3F500' },
  { name: '柠檬黄', hex: '#FFE800' },
  { name: '亮橘', hex: '#FF8A00' },
  { name: '橘红', hex: '#FF3D00' },
  { name: '番茄红', hex: '#E53935' },
  { name: '正红', hex: '#D50000' },
  { name: '玫红', hex: '#E91E63' },
  { name: '樱花粉', hex: '#FF80AB' },
  { name: '珊瑚粉', hex: '#FF8A80' },
  { name: '莓紫', hex: '#AD1457' },
  { name: '洋紫', hex: '#9C27B0' },
  { name: '深紫', hex: '#6A1B9A' },
  { name: '薰衣草紫', hex: '#B39DDB' },
  { name: '天蓝', hex: '#2196F3' },
  { name: '湖蓝', hex: '#00ACC1' },
  { name: '深蓝', hex: '#0D47A1' },
  { name: '孔雀蓝', hex: '#00897B' },
  { name: '松石绿', hex: '#00BFA5' },
  { name: '薄荷绿', hex: '#69F0AE' },
  { name: '浅绿', hex: '#B2FF59' },
  { name: '青柠绿', hex: '#AEEA00' },
  { name: '橄榄绿', hex: '#827717' },
  { name: '军绿', hex: '#4E5B31' },
  { name: '卡其', hex: '#C8B273' },
  { name: '土黄', hex: '#D6A419' },
  { name: '焦糖橙', hex: '#BF6C1F' },
  { name: '咖啡', hex: '#5D4037' },
  { name: '深褐', hex: '#3E2723' },
  { name: '暖灰', hex: '#9E9E9E' },
  { name: '冷灰', hex: '#607D8B' },
  { name: '银灰', hex: '#B0BEC5' },
  { name: '黑色', hex: '#212121' },
  { name: '白色', hex: '#FAFAFA' }
];

const ART_COLORS: NamedColor[] = [
  { name: '莫奈睡莲', hex: '#7FA8C9' },
  { name: '莫奈雾蓝', hex: '#A9C3D6' },
  { name: '梵高麦田', hex: '#E3B23C' },
  { name: '梵高星空', hex: '#1B3B6F' },
  { name: '梵高鸢尾', hex: '#5A4A8A' },
  { name: '马蒂斯橙', hex: '#E4572E' },
  { name: '马蒂斯玫红', hex: '#D64161' },
  { name: '蒙德里安红', hex: '#C8102E' },
  { name: '蒙德里安黄', hex: '#F2C300' },
  { name: '蒙德里安蓝', hex: '#0033A0' },
  { name: '克利暖黄', hex: '#F0B429' },
  { name: '克利砖红', hex: '#A23B2C' },
  { name: '康定斯基紫', hex: '#6D3F8C' },
  { name: '康定斯基蓝', hex: '#2B6CB0' },
  { name: '塞尚赭石', hex: '#A9714B' },
  { name: '塞尚橄榄', hex: '#6B7A3A' },
  { name: '高更日落', hex: '#D2703C' },
  { name: '高更棕榈', hex: '#2F6B4F' },
  { name: '德加芭蕾粉', hex: '#E8B7B7' },
  { name: '雷诺阿暖粉', hex: '#F0C9B9' },
  { name: '米罗红', hex: '#D93F3F' },
  { name: '米罗天蓝', hex: '#4FB3D9' },
  { name: '印象派青', hex: '#4E8C8A' },
  { name: '莫兰迪灰粉', hex: '#C9B8B4' },
  { name: '莫兰迪雾绿', hex: '#9EA98F' },
  { name: '莫兰迪土黄', hex: '#C7B08B' },
  { name: '抽象赭红', hex: '#8E4A42' },
  { name: '炭笔黑', hex: '#2B2B2B' },
  { name: '亚麻白', hex: '#F1EAD9' }
];

const MORANDI_COLORS: NamedColor[] = [
  // 灰粉
  { name: '灰调玫瑰', hex: '#C6A5A5', family: '灰粉' },
  { name: '灰粉桃', hex: '#D3B4B4', family: '灰粉' },
  { name: '尘粉', hex: '#CDB0AE', family: '灰粉' },
  { name: '淡灰玫', hex: '#B9959A', family: '灰粉' },
  { name: '旧玫瑰', hex: '#C08D8D', family: '灰粉' },
  // 灰绿
  { name: '灰豆绿', hex: '#A8B0A0', family: '灰绿' },
  { name: '雾绿', hex: '#A3B5A8', family: '灰绿' },
  { name: '橄榄灰', hex: '#9AA386', family: '灰绿' },
  { name: '苔灰', hex: '#8E9B86', family: '灰绿' },
  { name: '鼠尾草灰', hex: '#AAB4A5', family: '灰绿' },
  // 灰蓝
  { name: '雾霾蓝', hex: '#9AAAB8', family: '灰蓝' },
  { name: '灰钢蓝', hex: '#8C9AA8', family: '灰蓝' },
  { name: '青灰蓝', hex: '#93A5B3', family: '灰蓝' },
  { name: '旧牛仔', hex: '#7F92A0', family: '灰蓝' },
  { name: '灰湖蓝', hex: '#A6B7C0', family: '灰蓝' },
  // 灰黄
  { name: '暖灰米', hex: '#C9BCA6', family: '灰黄' },
  { name: '沙灰', hex: '#C2B49A', family: '灰黄' },
  { name: '灰卡其', hex: '#B5A88C', family: '灰黄' },
  { name: '燕麦灰', hex: '#CDBFAB', family: '灰黄' },
  { name: '灰亚麻', hex: '#BFB49F', family: '灰黄' },
  // 灰紫
  { name: '灰丁香', hex: '#AFA4B4', family: '灰紫' },
  { name: '藕灰', hex: '#B8A5AE', family: '灰紫' },
  { name: '灰紫藤', hex: '#A89BB0', family: '灰紫' },
  { name: '灰薰衣草', hex: '#B7ADBE', family: '灰紫' },
  { name: '暗梅灰', hex: '#8F7F8C', family: '灰紫' },
  // 灰褐
  { name: '灰褐', hex: '#9C8C7E', family: '灰褐' },
  { name: '灰咖', hex: '#A79585', family: '灰褐' },
  { name: '泥灰', hex: '#94867A', family: '灰褐' },
  { name: '灰驼', hex: '#AD9A88', family: '灰褐' },
  { name: '烟褐', hex: '#8B7B6C', family: '灰褐' }
];

const RETRO_COLORS: NamedColor[] = [
  // 招牌红
  { name: '旧招牌红', hex: '#C1443C', family: '招牌红' },
  { name: '复古胭脂', hex: '#B33B45', family: '招牌红' },
  { name: '砖红', hex: '#B5462F', family: '招牌红' },
  { name: '暗蔓越莓', hex: '#8E2F42', family: '招牌红' },
  { name: '老漆红', hex: '#A03A2E', family: '招牌红' },
  // 旧纸黄
  { name: '旧纸黄', hex: '#E2CDA4', family: '旧纸黄' },
  { name: '陈年纸', hex: '#D8C39A', family: '旧纸黄' },
  { name: '泛黄纸', hex: '#EAD9B4', family: '旧纸黄' },
  { name: '褪色金', hex: '#C9A85C', family: '旧纸黄' },
  { name: '芥末黄', hex: '#B58B3B', family: '旧纸黄' },
  // 墨绿
  { name: '复古墨绿', hex: '#2F4F3F', family: '墨绿' },
  { name: '旧薄荷', hex: '#7E9A82', family: '墨绿' },
  { name: '古董绿', hex: '#4E6E57', family: '墨绿' },
  { name: '暗松绿', hex: '#3B5C46', family: '墨绿' },
  { name: '褪色绿', hex: '#6F8871', family: '墨绿' },
  // 海军蓝
  { name: '复古海军蓝', hex: '#2C3E5C', family: '海军蓝' },
  { name: '旧牛仔蓝', hex: '#405B7A', family: '海军蓝' },
  { name: '暗青蓝', hex: '#34566B', family: '海军蓝' },
  { name: '老制服蓝', hex: '#3A4E68', family: '海军蓝' },
  { name: '褪色蓝', hex: '#6B8299', family: '海军蓝' },
  // 赭棕
  { name: '赭棕', hex: '#8A5A3B', family: '赭棕' },
  { name: '旧皮革', hex: '#7A4E34', family: '赭棕' },
  { name: '焦茶', hex: '#6B4A32', family: '赭棕' },
  { name: '复古胡桃', hex: '#5E3F2B', family: '赭棕' },
  { name: '陈木棕', hex: '#7C5B41', family: '赭棕' }
];

const NEON_COLORS: NamedColor[] = [
  // 荧光粉
  { name: '荧光粉', hex: '#FF1F8F', family: '荧光粉' },
  { name: '电光粉', hex: '#FF3DAE', family: '荧光粉' },
  { name: '霓虹玫红', hex: '#FF0A6C', family: '荧光粉' },
  { name: '荧光桃', hex: '#FF6AC1', family: '荧光粉' },
  { name: '紫外粉', hex: '#E0189B', family: '荧光粉' },
  // 荧光黄
  { name: '荧光黄', hex: '#FAFF00', family: '荧光黄' },
  { name: '电光黄', hex: '#EEFF3A', family: '荧光黄' },
  { name: '霓虹柠檬', hex: '#D7FF2E', family: '荧光黄' },
  { name: '荧光青柠', hex: '#C6FF00', family: '荧光黄' },
  { name: '亮霓黄', hex: '#FFFF5C', family: '荧光黄' },
  // 荧光绿
  { name: '荧光绿', hex: '#39FF14', family: '荧光绿' },
  { name: '电光绿', hex: '#00FF66', family: '荧光绿' },
  { name: '霓虹薄荷', hex: '#2BFFD0', family: '荧光绿' },
  { name: '荧光翠', hex: '#00F5A0', family: '荧光绿' },
  { name: '亮青绿', hex: '#00FFB3', family: '荧光绿' },
  // 电光蓝
  { name: '电光蓝', hex: '#1E90FF', family: '电光蓝' },
  { name: '霓虹蓝', hex: '#00CFFF', family: '电光蓝' },
  { name: '荧光天蓝', hex: '#4EE1FF', family: '电光蓝' },
  { name: '霓虹靛蓝', hex: '#2B4DFF', family: '电光蓝' },
  { name: '电光紫蓝', hex: '#6A5CFF', family: '电光蓝' },
  // 霓虹紫
  { name: '霓虹紫', hex: '#B026FF', family: '霓虹紫' },
  { name: '电光紫', hex: '#9B30FF', family: '霓虹紫' },
  { name: '荧光紫', hex: '#D95CFF', family: '霓虹紫' },
  { name: '紫外霓虹', hex: '#6E1BC9', family: '霓虹紫' },
  { name: '霓虹兰紫', hex: '#A15CFF', family: '霓虹紫' }
];

const EARTH_COLORS: NamedColor[] = [
  // 陶土
  { name: '陶土', hex: '#B4674E', family: '陶土' },
  { name: '赤陶', hex: '#A8593F', family: '陶土' },
  { name: '砖土', hex: '#9C4B35', family: '陶土' },
  { name: '沙陶', hex: '#C18163', family: '陶土' },
  { name: '红泥', hex: '#8E4A34', family: '陶土' },
  { name: '陶棕', hex: '#A9684B', family: '陶土' },
  // 沙石
  { name: '沙石', hex: '#D6C4A8', family: '沙石' },
  { name: '细沙', hex: '#E0D2BA', family: '沙石' },
  { name: '沙漠米', hex: '#CDB796', family: '沙石' },
  { name: '砾石灰', hex: '#BFB5A2', family: '沙石' },
  { name: '石砾', hex: '#B3AA98', family: '沙石' },
  { name: '沙丘', hex: '#D9C6A5', family: '沙石' },
  // 苔绿
  { name: '苔绿', hex: '#6E7F4F', family: '苔绿' },
  { name: '橄榄绿褐', hex: '#5E6B3E', family: '苔绿' },
  { name: '野苔', hex: '#7A8A5B', family: '苔绿' },
  { name: '干草绿', hex: '#8F9462', family: '苔绿' },
  { name: '松林绿', hex: '#4C5E43', family: '苔绿' },
  // 木褐
  { name: '木褐', hex: '#7A5B42', family: '木褐' },
  { name: '树皮褐', hex: '#66503C', family: '木褐' },
  { name: '深木', hex: '#5A4433', family: '木褐' },
  { name: '原木', hex: '#9A7B5A', family: '木褐' },
  { name: '老木', hex: '#6E563F', family: '木褐' },
  // 岩灰
  { name: '岩灰', hex: '#8A8B86', family: '岩灰' },
  { name: '石灰岩', hex: '#A2A39C', family: '岩灰' },
  { name: '玄武灰', hex: '#6B6D68', family: '岩灰' },
  { name: '卵石灰', hex: '#93958D', family: '岩灰' },
  { name: '砂岩灰', hex: '#B0AB9E', family: '岩灰' }
];

const POP_COLORS: NamedColor[] = [
  // 波普红
  { name: '波普红', hex: '#E60012', family: '波普红' },
  { name: '艳红', hex: '#FF1F2E', family: '波普红' },
  { name: '广告红', hex: '#FF2D55', family: '波普红' },
  { name: '樱桃汽水', hex: '#E8243C', family: '波普红' },
  { name: '糖果红', hex: '#FF5A5F', family: '波普红' },
  // 波普黄
  { name: '波普黄', hex: '#FFD400', family: '波普黄' },
  { name: '汽水黄', hex: '#FFE03D', family: '波普黄' },
  { name: '柠檬泡泡', hex: '#FFF04A', family: '波普黄' },
  { name: '广告黄', hex: '#FFC400', family: '波普黄' },
  { name: '蛋黄亮', hex: '#FFDE21', family: '波普黄' },
  // 波普蓝
  { name: '波普蓝', hex: '#0057FF', family: '波普蓝' },
  { name: '电光宝蓝', hex: '#0A6BFF', family: '波普蓝' },
  { name: '汽水蓝', hex: '#2DA9FF', family: '波普蓝' },
  { name: '漫画蓝', hex: '#1E88E5', family: '波普蓝' },
  { name: '糖果蓝', hex: '#5EC8FF', family: '波普蓝' },
  // 波普粉
  { name: '波普粉', hex: '#FF4FA3', family: '波普粉' },
  { name: '泡泡粉', hex: '#FF7ABA', family: '波普粉' },
  { name: '漫画粉', hex: '#FF9DC4', family: '波普粉' },
  { name: '樱桃粉', hex: '#FF5C8A', family: '波普粉' },
  { name: '糖果粉', hex: '#FFA8D0', family: '波普粉' },
  // 波普绿
  { name: '波普绿', hex: '#00C853', family: '波普绿' },
  { name: '汽水绿', hex: '#2EE06B', family: '波普绿' },
  { name: '漫画绿', hex: '#39D353', family: '波普绿' },
  { name: '荧光青绿', hex: '#00E5A0', family: '波普绿' },
  { name: '泡泡绿', hex: '#8AF56B', family: '波普绿' }
];

const CREAM_COLORS: NamedColor[] = [
  // 奶油白
  { name: '奶油白', hex: '#FFF6E5', family: '奶油白' },
  { name: '香草白', hex: '#FBF1DC', family: '奶油白' },
  { name: '牛奶白', hex: '#FFFBF3', family: '奶油白' },
  { name: '云朵奶油', hex: '#FAF3E7', family: '奶油白' },
  { name: '米白奶', hex: '#F7EFE0', family: '奶油白' },
  // 奶油粉
  { name: '奶油粉', hex: '#F7D5D5', family: '奶油粉' },
  { name: '草莓奶', hex: '#F6C9CE', family: '奶油粉' },
  { name: '奶桃粉', hex: '#FAD8C8', family: '奶油粉' },
  { name: '玫瑰奶', hex: '#EFC3C9', family: '奶油粉' },
  { name: '奶胭脂', hex: '#E8B4BC', family: '奶油粉' },
  // 奶油黄
  { name: '奶油黄', hex: '#FCE7A6', family: '奶油黄' },
  { name: '黄油奶', hex: '#F6DF92', family: '奶油黄' },
  { name: '蜂蜜奶', hex: '#F3D48A', family: '奶油黄' },
  { name: '香草奶', hex: '#F9EAC0', family: '奶油黄' },
  { name: '蛋奶黄', hex: '#FBE3B0', family: '奶油黄' },
  // 奶油绿
  { name: '奶油绿', hex: '#CFE8C2', family: '奶油绿' },
  { name: '开心果奶', hex: '#D6E8B8', family: '奶油绿' },
  { name: '薄荷奶', hex: '#CDEBDA', family: '奶油绿' },
  { name: '抹茶奶', hex: '#D3E0AE', family: '奶油绿' },
  { name: '奶青绿', hex: '#BFDDD0', family: '奶油绿' },
  // 奶油可可
  { name: '奶油可可', hex: '#C9A98F', family: '奶油可可' },
  { name: '奶咖', hex: '#BCA189', family: '奶油可可' },
  { name: '摩卡奶', hex: '#B08F73', family: '奶油可可' },
  { name: '焦糖奶', hex: '#C69B6D', family: '奶油可可' },
  { name: '可可粉奶', hex: '#B99579', family: '奶油可可' }
];

export const SWATCH_LIBRARIES: SwatchLibrary[] = [
  {
    id: 'chinese',
    name: '中国色',
    description: '中国传统色名与色系，可按红、橙黄、绿、青蓝、紫、褐、黑白分组浏览。',
    colors: CHINESE_COLORS
  },
  {
    id: 'macaron',
    name: '马卡龙色',
    description: '低饱和柔和粉彩，适合轻盈、甜美的界面与插画配色。',
    colors: MACARON_COLORS
  },
  {
    id: 'marker',
    name: '马克笔色',
    description: '高饱和度的马克笔常用色，适合手绘感标注与强调。',
    colors: MARKER_COLORS
  },
  {
    id: 'art',
    name: '艺术色',
    description: '取自印象派与现代绘画的艺术家配色，适合有氛围感的创作。',
    colors: ART_COLORS
  },
  {
    id: 'morandi',
    name: '莫兰迪色',
    description: '低饱和灰调的高级感配色，适合安静、克制的界面与产品摄影。',
    colors: MORANDI_COLORS
  },
  {
    id: 'retro',
    name: '复古色',
    description: '带着年代感的旧招牌与老纸张色调，适合复古海报与怀旧主题。',
    colors: RETRO_COLORS
  },
  {
    id: 'neon',
    name: '霓虹色',
    description: '高亮度的荧光与电光色，适合夜景、赛博与派对氛围。',
    colors: NEON_COLORS
  },
  {
    id: 'earth',
    name: '大地色',
    description: '取自泥土、岩石与草木的自然色调，适合户外与自然主题。',
    colors: EARTH_COLORS
  },
  {
    id: 'pop',
    name: '波普色',
    description: '高明度的广告与漫画撞色，适合波普风格与强视觉冲击。',
    colors: POP_COLORS
  },
  {
    id: 'cream',
    name: '奶油色',
    description: '柔和的奶感浅色调，适合甜品、家居与温柔治愈的界面。',
    colors: CREAM_COLORS
  }
];

export const SWATCH_LIBRARY_IDS: SwatchLibraryId[] = [
  'chinese',
  'macaron',
  'marker',
  'art',
  'morandi',
  'retro',
  'neon',
  'earth',
  'pop',
  'cream'
];