"""试卷 PDF 导出：将题目列表渲染为 HTML，通过 CSS print 样式输出"""

import json


def render_paper_html(*, title: str, questions: list[dict]) -> str:
    """生成可打印的试卷 HTML 字符串（前端 window.print() 或后端转 PDF 均可使用）"""
    items_html = ""
    for q in questions:
        idx = q.get("order_index", "")
        stem = q.get("stem", "")
        q_type = q.get("question_type", "")
        options = q.get("options", [])
        answer = q.get("answer", "")
        explanation = q.get("explanation", "")
        topic = q.get("topic_tag", "")
        difficulty = q.get("difficulty", "")

        type_label = {
            "single_choice": "单选题",
            "multiple_choice": "多选题",
            "fill_blank": "填空题",
            "short_answer": "简答题",
        }.get(q_type, q_type)

        difficulty_label = {"easy": "简单", "medium": "中等", "hard": "较难"}.get(difficulty, difficulty)

        options_html = ""
        if options:
            letters = "ABCDEFGH"
            options_html = "<div class='options'>"
            for i, opt in enumerate(options):
                letter = letters[i] if i < len(letters) else str(i + 1)
                options_html += f"<div class='option'>{letter}. {opt}</div>"
            options_html += "</div>"

        items_html += f"""
        <div class="question">
          <div class="q-header">
            <span class="q-num">第 {idx} 题</span>
            <span class="q-meta">{type_label} · {topic} · {difficulty_label}</span>
          </div>
          <div class="q-stem">{stem}</div>
          {options_html}
          <div class="q-answer"><strong>答案：</strong>{answer}</div>
          <div class="q-explanation"><strong>解析：</strong>{explanation}</div>
        </div>
        """

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>{title}</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      font-family: "SimSun", "宋体", serif;
      font-size: 14px;
      line-height: 1.8;
      color: #000;
      padding: 20mm 25mm;
    }}
    h1 {{
      text-align: center;
      font-size: 20px;
      margin-bottom: 8px;
    }}
    .meta {{
      text-align: center;
      font-size: 12px;
      color: #666;
      margin-bottom: 24px;
      border-bottom: 1px solid #000;
      padding-bottom: 8px;
    }}
    .question {{
      margin-bottom: 20px;
      page-break-inside: avoid;
    }}
    .q-header {{
      display: flex;
      justify-content: space-between;
      margin-bottom: 4px;
    }}
    .q-num {{ font-weight: bold; }}
    .q-meta {{ font-size: 12px; color: #888; }}
    .q-stem {{ margin-bottom: 6px; }}
    .options {{ margin: 4px 0 8px 16px; }}
    .option {{ margin-bottom: 2px; }}
    .q-answer {{
      font-size: 13px;
      color: #1a6a1a;
      margin-top: 6px;
    }}
    .q-explanation {{
      font-size: 12px;
      color: #555;
      margin-top: 2px;
    }}
    @media print {{
      body {{ padding: 0; }}
      .q-answer, .q-explanation {{ display: none; }}
    }}
  </style>
</head>
<body>
  <h1>{title}</h1>
  <div class="meta">共 {len(questions)} 题</div>
  {items_html}
</body>
</html>"""


def render_paper_to_pdf(*, title: str, questions: list[dict]) -> bytes:
    """将试卷渲染为 PDF 字节流，使用 weasyprint（如已安装）或回退到 HTML bytes"""
    html_content = render_paper_html(title=title, questions=questions)
    try:
        import weasyprint  # type: ignore

        return weasyprint.HTML(string=html_content).write_pdf()
    except ImportError:
        # weasyprint 未安装时，返回 HTML 内容（前端可用 window.print() 代替）
        return html_content.encode("utf-8")
