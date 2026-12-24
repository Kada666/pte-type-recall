/**
 * 内置 PTE 高频 / 易拼错核心词库（原型示例，持续扩充）
 * 原则：每个单词只保留「一个浓缩的核心中文释义」，拒绝冗长多义项干扰联想。
 */
window.BUILTIN_PTE_WORDS = [
  // === 易拼错高频词 ===
  {
    id: "builtin-accommodation",
    word: "accommodation",
    meaning: "住宿",
    pos: "n.",
    phonetic: "/əˌkɒməˈdeɪʃn/",
    tag: "易拼错",
    note: "双 c 双 m：ac-com-mo-da-tion"
  },
  {
    id: "builtin-environment",
    word: "environment",
    meaning: "环境",
    pos: "n.",
    phonetic: "/ɪnˈvaɪrənmənt/",
    tag: "易拼错",
    note: "不要漏掉中间的 n：en-vi-ron-ment"
  },
  {
    id: "builtin-government",
    word: "government",
    meaning: "政府",
    pos: "n.",
    phonetic: "/ˈɡʌvənmənt/",
    tag: "易拼错",
    note: "注意中间的 n：go-vern-ment"
  },
  {
    id: "builtin-questionnaire",
    word: "questionnaire",
    meaning: "调查问卷",
    pos: "n.",
    phonetic: "/ˌkwestʃəˈneə(r)/",
    tag: "易拼错",
    note: "双 n + aire：question-naire"
  },
  {
    id: "builtin-curriculum",
    word: "curriculum",
    meaning: "课程体系",
    pos: "n.",
    phonetic: "/kəˈrɪkjələm/",
    tag: "易拼错",
    note: "双 r + ulum：cur-ri-cu-lum"
  },
  {
    id: "builtin-committee",
    word: "committee",
    meaning: "委员会",
    pos: "n.",
    phonetic: "/kəˈmɪti/",
    tag: "易拼错",
    note: "三组双字母：mm / tt / ee"
  },
  {
    id: "builtin-necessary",
    word: "necessary",
    meaning: "必要的",
    pos: "adj.",
    phonetic: "/ˈnesəsəri/",
    tag: "易拼错",
    note: "单 c 双 s：ne-ces-sa-ry"
  },
  {
    id: "builtin-colleague",
    word: "colleague",
    meaning: "同事",
    pos: "n.",
    phonetic: "/ˈkɒliːɡ/",
    tag: "易拼错",
    note: "双 l + eague：col-league"
  },
  {
    id: "builtin-separate",
    word: "separate",
    meaning: "分开的 / 隔离",
    pos: "adj./v.",
    phonetic: "/ˈseprət/",
    tag: "易拼错",
    note: "中间是 a 不是 e：sep-a-rate"
  },
  {
    id: "builtin-maintenance",
    word: "maintenance",
    meaning: "维护 / 保养",
    pos: "n.",
    phonetic: "/ˈmeɪntənəns/",
    tag: "易拼错",
    note: "中间是 ten 不是 tain：main-te-nance"
  },
  {
    id: "builtin-privilege",
    word: "privilege",
    meaning: "特权",
    pos: "n.",
    phonetic: "/ˈprɪvəlɪdʒ/",
    tag: "易拼错",
    note: "没有 d：priv-i-lege"
  },
  {
    id: "builtin-recommend",
    word: "recommend",
    meaning: "推荐",
    pos: "v.",
    phonetic: "/ˌrekəˈmend/",
    tag: "易拼错",
    note: "单 c 双 m：re-com-mend"
  },
  {
    id: "builtin-embarrassment",
    word: "embarrassment",
    meaning: "尴尬",
    pos: "n.",
    phonetic: "/ɪmˈbærəsmənt/",
    tag: "易拼错",
    note: "双 r 双 s：em-bar-rass-ment"
  },
  {
    id: "builtin-entrepreneur",
    word: "entrepreneur",
    meaning: "企业家",
    pos: "n.",
    phonetic: "/ˌɒntrəprəˈnɜː(r)/",
    tag: "易拼错",
    note: "法语借词：en-tre-pre-neur"
  },
  {
    id: "builtin-bureaucracy",
    word: "bureaucracy",
    meaning: "官僚体制",
    pos: "n.",
    phonetic: "/bjʊəˈrɒkrəsi/",
    tag: "易拼错",
    note: "bureau + cracy：注意 eau 组合"
  },

  // === WFD 高频词 ===
  {
    id: "builtin-assignment",
    word: "assignment",
    meaning: "作业 / 任务",
    pos: "n.",
    phonetic: "/əˈsaɪnmənt/",
    tag: "WFD高频",
    note: "双 s，不要漏掉 g：as-sign-ment"
  },
  {
    id: "builtin-bibliography",
    word: "bibliography",
    meaning: "参考文献目录",
    pos: "n.",
    phonetic: "/ˌbɪbliˈɒɡrəfi/",
    tag: "WFD高频",
    note: "biblio + graphy"
  },
  {
    id: "builtin-deadline",
    word: "deadline",
    meaning: "截止日期",
    pos: "n.",
    phonetic: "/ˈdedlaɪn/",
    tag: "WFD高频",
    note: "合成词无空格：dead-line"
  },
  {
    id: "builtin-extension",
    word: "extension",
    meaning: "延期",
    pos: "n.",
    phonetic: "/ɪkˈstenʃn/",
    tag: "WFD高频",
    note: "结尾是 -sion 不是 -tion"
  },
  {
    id: "builtin-laboratory",
    word: "laboratory",
    meaning: "实验室",
    pos: "n.",
    phonetic: "/ləˈbɒrətri/",
    tag: "WFD高频",
    note: "注意澳音/英音常弱读中间的 o：la-bo-ra-to-ry"
  },
  {
    id: "builtin-lecture",
    word: "lecture",
    meaning: "讲座 / 课程",
    pos: "n.",
    phonetic: "/ˈlektʃə(r)/",
    tag: "WFD高频",
    note: "WFD 极高频，注意单复数辨音"
  },
  {
    id: "builtin-orientation",
    word: "orientation",
    meaning: "迎新会 / 方向",
    pos: "n.",
    phonetic: "/ˌɔːriənˈteɪʃn/",
    tag: "WFD高频",
    note: "orient + ation"
  },
  {
    id: "builtin-plagiarism",
    word: "plagiarism",
    meaning: "抄袭 / 剽窃",
    pos: "n.",
    phonetic: "/ˈpleɪdʒərɪzəm/",
    tag: "WFD高频",
    note: "注意 gia：pla-gia-rism"
  },
  {
    id: "builtin-prerequisite",
    word: "prerequisite",
    meaning: "先修条件",
    pos: "n.",
    phonetic: "/ˌpriːˈrekwəzɪt/",
    tag: "WFD高频",
    note: "pre + requisite"
  },
  {
    id: "builtin-professor",
    word: "professor",
    meaning: "教授",
    pos: "n.",
    phonetic: "/prəˈfesə(r)/",
    tag: "WFD高频",
    note: "单 f 双 s，结尾是 -or"
  },
  {
    id: "builtin-schedule",
    word: "schedule",
    meaning: "日程安排",
    pos: "n.",
    phonetic: "/ˈʃedjuːl/",
    tag: "WFD高频",
    note: "英音读 /ʃedjuːl/，美音读 /ˈskedʒuːl/"
  },
  {
    id: "builtin-semester",
    word: "semester",
    meaning: "学期",
    pos: "n.",
    phonetic: "/sɪˈmestə(r)/",
    tag: "WFD高频",
    note: "se-mes-ter"
  },
  {
    id: "builtin-seminar",
    word: "seminar",
    meaning: "研讨会",
    pos: "n.",
    phonetic: "/ˈsemɪnɑː(r)/",
    tag: "WFD高频",
    note: "结尾是 -ar：se-mi-nar"
  },
  {
    id: "builtin-tuition",
    word: "tuition",
    meaning: "学费",
    pos: "n.",
    phonetic: "/tjuˈɪʃn/",
    tag: "WFD高频",
    note: "不要漏掉第二个 i：tu-i-tion"
  },
  {
    id: "builtin-undergraduate",
    word: "undergraduate",
    meaning: "本科生",
    pos: "n.",
    phonetic: "/ˌʌndəˈɡrædʒuət/",
    tag: "WFD高频",
    note: "under + graduate"
  },

  // === 学术核心词 ===
  {
    id: "builtin-phenomenon",
    word: "phenomenon",
    meaning: "现象",
    pos: "n.",
    phonetic: "/fəˈnɒmɪnən/",
    tag: "学术核心",
    note: "单数 -on，复数 phenomena"
  },
  {
    id: "builtin-hypothesis",
    word: "hypothesis",
    meaning: "假设",
    pos: "n.",
    phonetic: "/haɪˈpɒθəsɪs/",
    tag: "学术核心",
    note: "hypo + thesis"
  },
  {
    id: "builtin-methodology",
    word: "methodology",
    meaning: "方法论",
    pos: "n.",
    phonetic: "/ˌmeθəˈdɒlədʒi/",
    tag: "学术核心",
    note: "method + ology"
  },
  {
    id: "builtin-architecture",
    word: "architecture",
    meaning: "建筑学 / 架构",
    pos: "n.",
    phonetic: "/ˈɑːkɪtektʃə(r)/",
    tag: "学术核心",
    note: "ar-chi-tec-ture"
  },
  {
    id: "builtin-archaeology",
    word: "archaeology",
    meaning: "考古学",
    pos: "n.",
    phonetic: "/ˌɑːkiˈɒlədʒi/",
    tag: "学术核心",
    note: "英式带 ae：ar-chae-o-lo-gy"
  },
  {
    id: "builtin-psychology",
    word: "psychology",
    meaning: "心理学",
    pos: "n.",
    phonetic: "/saɪˈkɒlədʒi/",
    tag: "学术核心",
    note: "开头不发音的 p：psy-cho-lo-gy"
  },
  {
    id: "builtin-philosophy",
    word: "philosophy",
    meaning: "哲学",
    pos: "n.",
    phonetic: "/fəˈlɒsəfi/",
    tag: "学术核心",
    note: "两个 ph：phi-lo-so-phy"
  },
  {
    id: "builtin-metabolism",
    word: "metabolism",
    meaning: "新陈代谢",
    pos: "n.",
    phonetic: "/məˈtæbəlɪzəm/",
    tag: "学术核心",
    note: "me-ta-bo-lism"
  },
  {
    id: "builtin-biodiversity",
    word: "biodiversity",
    meaning: "生物多样性",
    pos: "n.",
    phonetic: "/ˌbaɪəʊdaɪˈvɜːsəti/",
    tag: "学术核心",
    note: "bio + diversity"
  },
  {
    id: "builtin-sustainability",
    word: "sustainability",
    meaning: "可持续性",
    pos: "n.",
    phonetic: "/səˌsteɪnəˈbɪləti/",
    tag: "学术核心",
    note: "sustain + ability"
  },
  {
    id: "builtin-infrastructure",
    word: "infrastructure",
    meaning: "基础设施",
    pos: "n.",
    phonetic: "/ˈɪnfrəstrʌktʃə(r)/",
    tag: "学术核心",
    note: "infra + structure"
  },
  {
    id: "builtin-anthropology",
    word: "anthropology",
    meaning: "人类学",
    pos: "n.",
    phonetic: "/ˌænθrəˈpɒlədʒi/",
    tag: "学术核心",
    note: "an-thro-po-lo-gy"
  },
  {
    id: "builtin-statistics",
    word: "statistics",
    meaning: "统计学 / 数据",
    pos: "n.",
    phonetic: "/stəˈtɪstɪks/",
    tag: "学术核心",
    note: "sta-tis-tics，注意三个 t"
  },
  {
    id: "builtin-innovation",
    word: "innovation",
    meaning: "创新",
    pos: "n.",
    phonetic: "/ˌɪnəˈveɪʃn/",
    tag: "学术核心",
    note: "双 n：in-no-va-tion"
  },
  {
    id: "builtin-algorithm",
    word: "algorithm",
    meaning: "算法",
    pos: "n.",
    phonetic: "/ˈælɡərɪðəm/",
    tag: "学术核心",
    note: "结尾是 -thm：al-go-ri-thm"
  },

  // === 写作与 SST 高频词 ===
  {
    id: "builtin-significantly",
    word: "significantly",
    meaning: "显著地",
    pos: "adv.",
    phonetic: "/sɪɡˈnɪfɪkəntli/",
    tag: "写作高频",
    note: "signifi-cant-ly"
  },
  {
    id: "builtin-consequently",
    word: "consequently",
    meaning: "因此 / 结果",
    pos: "adv.",
    phonetic: "/ˈkɒnsɪkwəntli/",
    tag: "写作高频",
    note: "con-se-quent-ly"
  },
  {
    id: "builtin-nevertheless",
    word: "nevertheless",
    meaning: "尽管如此",
    pos: "adv.",
    phonetic: "/ˌnevəðəˈles/",
    tag: "写作高频",
    note: "三词合一：never-the-less"
  },
  {
    id: "builtin-contemporary",
    word: "contemporary",
    meaning: "当代的",
    pos: "adj.",
    phonetic: "/kənˈtemprəri/",
    tag: "写作高频",
    note: "con-tem-po-ra-ry"
  },
  {
    id: "builtin-deteriorate",
    word: "deteriorate",
    meaning: "恶化",
    pos: "v.",
    phonetic: "/dɪˈtɪəriəreɪt/",
    tag: "写作高频",
    note: "de-te-ri-o-rate"
  },
  {
    id: "builtin-implement",
    word: "implement",
    meaning: "实施 / 落实",
    pos: "v.",
    phonetic: "/ˈɪmplɪment/",
    tag: "写作高频",
    note: "im-ple-ment"
  },
  {
    id: "builtin-efficiency",
    word: "efficiency",
    meaning: "效率",
    pos: "n.",
    phonetic: "/ɪˈfɪʃnsi/",
    tag: "写作高频",
    note: "双 f + iency：ef-fi-cien-cy"
  },
  {
    id: "builtin-perspective",
    word: "perspective",
    meaning: "视角 / 观点",
    pos: "n.",
    phonetic: "/pəˈspektɪv/",
    tag: "写作高频",
    note: "per-spec-tive"
  },
  {
    id: "builtin-opportunity",
    word: "opportunity",
    meaning: "机会",
    pos: "n.",
    phonetic: "/ˌɒpəˈtjuːnəti/",
    tag: "写作高频",
    note: "双 p：op-por-tu-ni-ty"
  },
  {
    id: "builtin-controversial",
    word: "controversial",
    meaning: "有争议的",
    pos: "adj.",
    phonetic: "/ˌkɒntrəˈvɜːʃl/",
    tag: "写作高频",
    note: "con-tro-ver-sial"
  }
];
