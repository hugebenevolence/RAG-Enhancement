export type StrategyMetric = {
  id:
    | "bm25"
    | "hybrid"
    | "hybrid_rrf"
    | "hyde"
    | "cross_encoder"
    | "mmr"
    | "semantic";
  label: string;
  profile: "baseline_recursive" | "semantic";
  description: string;
  metrics: {
    faithfulness: number;
    answerRelevancy: number;
    contextPrecision: number;
    contextRecall: number;
  };
};

export const strategyCatalog: StrategyMetric[] = [
  {
    id: "hybrid_rrf",
    label: "Hybrid RRF",
    profile: "baseline_recursive",
    description: "Dense and sparse retrieval fused with reciprocal rank fusion.",
    metrics: {
      faithfulness: 0.8558,
      answerRelevancy: 0.5746,
      contextPrecision: 0.7957,
      contextRecall: 0.7965,
    },
  },
  {
    id: "semantic",
    label: "Semantic",
    profile: "semantic",
    description: "Semantic chunked corpus with vector retrieval.",
    metrics: {
      faithfulness: 0.809,
      answerRelevancy: 0.611,
      contextPrecision: 0.8301,
      contextRecall: 0.6285,
    },
  },
  {
    id: "cross_encoder",
    label: "Cross Encoder",
    profile: "baseline_recursive",
    description: "Vector retrieval followed by Qwen reranking.",
    metrics: {
      faithfulness: 0.7646,
      answerRelevancy: 0.6121,
      contextPrecision: 0.8237,
      contextRecall: 0.7061,
    },
  },
  {
    id: "hyde",
    label: "HyDE",
    profile: "baseline_recursive",
    description: "Hypothetical answer passage generated before retrieval.",
    metrics: {
      faithfulness: 0.8071,
      answerRelevancy: 0.4967,
      contextPrecision: 0.8045,
      contextRecall: 0.6321,
    },
  },
  {
    id: "mmr",
    label: "MMR",
    profile: "baseline_recursive",
    description: "Diverse vector retrieval with maximal marginal relevance.",
    metrics: {
      faithfulness: 0.7711,
      answerRelevancy: 0.4924,
      contextPrecision: 0.8029,
      contextRecall: 0.5951,
    },
  },
  {
    id: "hybrid",
    label: "Hybrid",
    profile: "baseline_recursive",
    description: "Interleaves BM25 and vector retrieval without fusion scoring.",
    metrics: {
      faithfulness: 0.7878,
      answerRelevancy: 0.5514,
      contextPrecision: 0.5729,
      contextRecall: 0.7311,
    },
  },
  {
    id: "bm25",
    label: "BM25",
    profile: "baseline_recursive",
    description: "Keyword only retrieval with Vietnamese tokenization.",
    metrics: {
      faithfulness: 0.4414,
      answerRelevancy: 0.293,
      contextPrecision: 0.3601,
      contextRecall: 0.5064,
    },
  },
];

export const mockResults = {
  hybrid_rrf: {
    answer:
      "Một hợp đồng dân sự có hiệu lực khi chủ thể có năng lực phù hợp, việc giao kết là tự nguyện, mục đích và nội dung không vi phạm điều cấm của luật và hình thức đáp ứng yêu cầu pháp luật nếu loại hợp đồng đó bắt buộc phải lập theo hình thức nhất định.",
    contexts: [
      "Điều kiện có hiệu lực của giao dịch dân sự gồm năng lực pháp luật, năng lực hành vi dân sự phù hợp với giao dịch được xác lập, sự tự nguyện, mục đích và nội dung không vi phạm điều cấm của luật và không trái đạo đức xã hội.",
      "Trong trường hợp pháp luật quy định giao dịch phải được thể hiện bằng văn bản, công chứng, chứng thực hoặc đăng ký thì việc không tuân thủ hình thức có thể làm giao dịch vô hiệu.",
      "Đối với hợp đồng dân sự, các điều kiện có hiệu lực của giao dịch dân sự được áp dụng tương tự để xác định giá trị ràng buộc giữa các bên.",
    ],
    debug: [
      "RRF đặt văn bản về điều kiện hiệu lực lên hạng 1 nhờ xuất hiện ở cả BM25 và vector search.",
      "BM25 bổ sung câu chứa cụm “điều cấm của luật”, giúp câu trả lời bám sát điều kiện pháp lý.",
      "Vector search kéo thêm ngữ cảnh về hình thức hợp đồng khi câu hỏi mở rộng sang trường hợp bắt buộc công chứng.",
    ],
  },
  semantic: {
    answer:
      "Hợp đồng dân sự phát sinh hiệu lực khi các bên có đủ năng lực, thống nhất ý chí một cách tự nguyện, nội dung không trái luật và không trái đạo đức xã hội. Nếu pháp luật yêu cầu hình thức bắt buộc thì điều kiện hình thức cũng phải được đáp ứng.",
    contexts: [
      "Các câu trong cùng một chunk semantic đều xoay quanh hiệu lực giao dịch nên phần trả lời ít phải ghép rời rạc nhiều mảnh văn bản.",
      "Chunk semantic tách riêng phần quy định về hình thức khỏi phần quy định về năng lực, giúp truy vết điều kiện rõ hơn.",
      "Phần hồi tưởng ngữ cảnh có độ chính xác cao nhưng độ bao phủ thấp hơn hybrid RRF khi câu hỏi cần nhiều đoạn luật lân cận.",
    ],
    debug: [
      "Semantic chunking tạo context liền mạch hơn nên answer relevancy cao.",
      "Recall thấp hơn do ít lấy được các đoạn kề cận ngoài cluster ngữ nghĩa chính.",
    ],
  },
  cross_encoder: {
    answer:
      "Để hợp đồng dân sự có hiệu lực, các bên phải có năng lực phù hợp, tự nguyện giao kết, mục đích và nội dung không vi phạm điều cấm hoặc trái đạo đức xã hội. Với hợp đồng mà luật yêu cầu hình thức bắt buộc, điều kiện về văn bản hoặc công chứng cũng là yếu tố quyết định hiệu lực.",
    contexts: [
      "Cross encoder giữ lại các đoạn có tín hiệu trả lời trực tiếp nhất sau khi vector retrieval ban đầu lấy 10 ứng viên.",
      "Ngữ cảnh được sắp xếp lại theo mức độ ăn khớp với câu hỏi thay vì chỉ theo khoảng cách embedding.",
      "Một số đoạn mô tả khái niệm chung bị loại để ưu tiên điều khoản nêu điều kiện cụ thể.",
    ],
    debug: [
      "Precision cao vì reranker loại các đoạn nền ít trực tiếp.",
      "Faithfulness giảm nhẹ do mất một số đoạn bổ trợ cho trường hợp ngoại lệ về hình thức.",
    ],
  },
  hyde: {
    answer:
      "Trong thực tiễn, hợp đồng dân sự chỉ có hiệu lực khi đáp ứng đủ điều kiện về chủ thể, ý chí tự nguyện, nội dung hợp pháp và hình thức bắt buộc nếu luật có yêu cầu. Đây là nhóm điều kiện được dùng để xem xét giá trị ràng buộc của hợp đồng ngay từ thời điểm giao kết.",
    contexts: [
      "HyDE sinh một đoạn giả định giàu thuật ngữ nên vector search lấy được nhiều đoạn gần với cách diễn đạt học thuật.",
      "Các đoạn thu hồi tốt cho câu hỏi khái quát nhưng đôi khi bỏ sót mệnh đề chi tiết như hậu quả pháp lý của việc sai hình thức.",
    ],
    debug: [
      "Hypothetical passage làm recall tăng so với vector baseline.",
      "Câu trả lời có xu hướng cô đọng nhưng ít chi tiết dẫn chiếu hơn.",
    ],
  },
  mmr: {
    answer:
      "Hợp đồng dân sự có hiệu lực khi bảo đảm điều kiện về năng lực chủ thể, tự nguyện, nội dung hợp pháp và hình thức hợp lệ trong trường hợp luật bắt buộc. MMR giúp lấy ngữ cảnh đa dạng hơn giữa các điều kiện này trước khi tạo câu trả lời.",
    contexts: [
      "MMR chủ động giảm trùng lặp nên các đoạn lấy về trải rộng theo nhiều ý, từ năng lực tới hình thức.",
      "Độ đa dạng cao hơn nhưng đôi lúc bỏ mất một đoạn rất sát câu hỏi vì ưu tiên phủ phổ thông tin.",
    ],
    debug: [
      "MMR phù hợp khi muốn cân bằng giữa liên quan và đa dạng.",
      "Kết quả có lợi cho compare nhưng không phải best overall.",
    ],
  },
  hybrid: {
    answer:
      "Các điều kiện cơ bản để hợp đồng dân sự có hiệu lực gồm năng lực chủ thể, ý chí tự nguyện, nội dung không trái luật và điều kiện về hình thức nếu pháp luật quy định. Hybrid interleave giúp kết hợp đoạn luật bám từ khóa với đoạn luật gần nghĩa.",
    contexts: [
      "Kết quả được xen kẽ giữa BM25 và vector search nên có độ phủ khá tốt cho câu hỏi pháp lý ngắn.",
      "Do không có bước fusion scoring nên thứ hạng cuối còn phụ thuộc mạnh vào thứ tự đầu ra từ từng retriever.",
    ],
    debug: [
      "Dễ hiểu và nhẹ hơn RRF nhưng thứ hạng cuối kém ổn định hơn.",
    ],
  },
  bm25: {
    answer:
      "Hợp đồng dân sự có hiệu lực khi các điều kiện pháp luật quy định được đáp ứng. Tuy nhiên với BM25 thuần, câu trả lời dễ thiếu các ý phụ nếu từ khóa trong văn bản và câu hỏi không trùng khớp đầy đủ.",
    contexts: [
      "BM25 tìm rất tốt khi câu hỏi trùng đúng cụm điều kiện có hiệu lực, nhưng yếu hơn khi văn bản dùng cách diễn đạt khác.",
      "Một số đoạn quan trọng không được kéo lên vì khác bề mặt từ vựng dù vẫn cùng nội dung pháp lý.",
    ],
    debug: [
      "Baseline mạnh về truy xuất chính xác từ khóa nhưng kém về độ bao phủ.",
    ],
  },
} as const;

export const mockJobs = [
  {
    id: 204,
    kind: "evaluate",
    status: "running",
    label: "semantic on testset.json",
    progress: "Scoring 32 of 52 prompts",
    updatedAt: "2 minutes ago",
  },
  {
    id: 203,
    kind: "index",
    status: "queued",
    label: "baseline_recursive rebuild",
    progress: "Queued in Redis",
    updatedAt: "6 minutes ago",
  },
  {
    id: 202,
    kind: "evaluate",
    status: "succeeded",
    label: "hybrid_rrf on full testset",
    progress: "Artifacts saved to report.pdf",
    updatedAt: "28 minutes ago",
  },
];

export const mockEvaluations = [
  {
    id: 91,
    strategy: "hybrid_rrf",
    sampleSize: 52,
    metrics: {
      faithfulness: 0.8558,
      answerRelevancy: 0.5746,
      contextPrecision: 0.7957,
      contextRecall: 0.7965,
    },
    createdAt: "2026 04 21 18:52",
    artifacts: ["summary.json", "rows.csv", "report.pdf"],
  },
  {
    id: 90,
    strategy: "semantic",
    sampleSize: 52,
    metrics: {
      faithfulness: 0.809,
      answerRelevancy: 0.611,
      contextPrecision: 0.8301,
      contextRecall: 0.6285,
    },
    createdAt: "2026 04 21 18:17",
    artifacts: ["summary.json", "rows.csv", "report.pdf"],
  },
  {
    id: 89,
    strategy: "cross_encoder",
    sampleSize: 52,
    metrics: {
      faithfulness: 0.7646,
      answerRelevancy: 0.6121,
      contextPrecision: 0.8237,
      contextRecall: 0.7061,
    },
    createdAt: "2026 04 21 17:44",
    artifacts: ["summary.json", "rows.csv", "report.pdf"],
  },
];
