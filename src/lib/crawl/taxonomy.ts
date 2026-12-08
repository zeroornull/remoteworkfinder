// @ts-nocheck
const RULES = [
  ['ai_data', /标注|数据标注|ai\s*训练|ai trainers?|\brlhf\b|search evaluator|搜索结果评估/i],
  ['video', /剪辑|视频剪辑|video editor/i],
  ['design', /设计|修图|\bdesigner\b|ui\/ux/i],
  ['writing', /文案|写作|copywriter|content writer/i],
  ['translation', /翻译|translator|localization|本地化|review lead/i],
  ['tutoring', /教学|辅导|\btutor\b/i],
  ['support', /客服|技术支持|customer support|virtual assistant/i],
  ['data_entry', /数据录入|data entry/i],
  ['marketing', /运营|营销|销售|\bsales\b|market(?:ing|er)|business development|商务拓展|\bgrowth\b/i],
  ['dev', /工程师|开发|程序员|\bengineer\b|\bdeveloper\b|编程|\bprogramming\b|golang|前端|后端/i],
]

/** Title first. Null when nothing matches; the catalog's "其他" bucket is not forced. */
export function categorize(title, sourceCategory = '') {
  const text = `${title || ''} ${sourceCategory || ''}`
  for (const [slug, re] of RULES) {
    if (re.test(text)) return slug
  }
  return null
}

export const CATEGORY_SLUGS = /** @type {string[]} */ (RULES.map(([slug]) => slug))

export const CATEGORY_LABELS = {
  ai_data: 'AI 训练与标注',
  video: '剪辑',
  design: '设计',
  writing: '写作',
  translation: '翻译',
  tutoring: '教学辅导',
  support: '客服助理',
  data_entry: '数据录入',
  marketing: '运营营销',
  dev: '编程',
}
