import catalog from '../content/plans.json';

export const parts = {
  A: '조직과 원칙', B: '운영 절차', C: '자산 조사와 전환',
  D: '브랜드와 사용자 경험', E: '기술과 인프라', F: '구현과 운영',
};

export const plans = catalog.map(plan => ({
  ...plan, topic: parts[plan.part as keyof typeof parts],
  href: `https://github.com/inha-oss/.github/blob/main/docs/${plan.file}.md`,
}));
