"""种子数据: 55个 AI/科技 RSS 信源, 按 DEVELOPMENT.md 的 weight 分级
用法: docker compose exec api python seed_sources.py
"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))

from app.db import SessionLocal
from app.models import Source

SOURCES = [
    # ========== 官方一手 (weight 1.5): 模型厂商 / 芯片原厂 / 云大厂 ==========
    # 国际模型厂商
    {"name": "OpenAI Blog",              "type": "rss", "url": "https://openai.com/blog/rss.xml",                 "weight": 1.5, "category_hint": "模型"},
    {"name": "Anthropic Blog",           "type": "rss", "url": "https://www.anthropic.com/blog/rss.xml",           "weight": 1.5, "category_hint": "模型"},
    {"name": "Google DeepMind Blog",     "type": "rss", "url": "https://deepmind.google/blog/rss.xml",             "weight": 1.5, "category_hint": "模型"},
    {"name": "Meta AI Blog",             "type": "rss", "url": "https://ai.meta.com/blog/feed.xml",                 "weight": 1.5, "category_hint": "模型"},
    {"name": "Mistral AI Blog",          "type": "rss", "url": "https://mistral.ai/news/rss.xml",                  "weight": 1.2, "category_hint": "模型"},
    {"name": "xAI Blog",                 "type": "rss", "url": "https://x.ai/blog/rss.xml",                        "weight": 1.5, "category_hint": "模型"},
    {"name": "Cohere Blog",              "type": "rss", "url": "https://cohere.com/blog/rss.xml",                  "weight": 1.2, "category_hint": "模型"},
    # 中国模型厂商
    {"name": "DeepSeek 官方",             "type": "rss", "url": "https://api-docs.deepseek.com/news/rss.xml",        "weight": 1.5, "category_hint": "模型"},
    {"name": "通义千问 (阿里)",           "type": "rss", "url": "https://tongyi.aliyun.com/blog/rss.xml",            "weight": 1.5, "category_hint": "模型"},
    {"name": "字节跳动 Seed",             "type": "rss", "url": "https://team.doubao.com/rss",                      "weight": 1.5, "category_hint": "模型"},
    {"name": "智谱 AI",                  "type": "rss", "url": "https://www.zhipuai.cn/blog/rss.xml",              "weight": 1.2, "category_hint": "模型"},
    # 芯片
    {"name": "NVIDIA AI Blog",           "type": "rss", "url": "https://blogs.nvidia.com/ai/rss/",                  "weight": 1.5, "category_hint": "芯片"},
    {"name": "Intel AI Blog",            "type": "rss", "url": "https://community.intel.com/t5/Blogs/Tech-Innovation/Artificial-Intelligence/bg-p/blog-ai/rss", "weight": 1.2, "category_hint": "芯片"},
    {"name": "AMD AI Blog",              "type": "rss", "url": "https://community.amd.com/t5/ai/ct-p/ai",          "weight": 1.2, "category_hint": "芯片"},
    {"name": "Cerebras Blog",            "type": "rss", "url": "https://cerebras.ai/blog/rss.xml",                  "weight": 1.2, "category_hint": "芯片"},
    # 国际云
    {"name": "AWS ML Blog",              "type": "rss", "url": "https://aws.amazon.com/blogs/machine-learning/feed/", "weight": 1.5, "category_hint": "云"},
    {"name": "Google Cloud AI Blog",     "type": "rss", "url": "https://cloud.google.com/blog/products/ai-machine-learning/rss", "weight": 1.5, "category_hint": "云"},
    {"name": "Azure AI Blog",            "type": "rss", "url": "https://devblogs.microsoft.com/ai/feed/",           "weight": 1.5, "category_hint": "云"},
    # 中国云
    {"name": "阿里云 AI",                "type": "rss", "url": "https://www.aliyun.com/rss/ai",                     "weight": 1.5, "category_hint": "云"},
    {"name": "火山引擎 AI",              "type": "rss", "url": "https://www.volcengine.com/theme/525369-R/feed",     "weight": 1.5, "category_hint": "云"},
    {"name": "华为云 AI",                "type": "rss", "url": "https://www.huaweicloud.com/blogs/ai/rss.xml",       "weight": 1.5, "category_hint": "云"},

    # ========== 一线分析与论文 (weight 1.2) ==========
    {"name": "Stability AI Blog",        "type": "rss", "url": "https://stability.ai/blog?format=rss",              "weight": 1.2, "category_hint": "模型"},
    {"name": "Hugging Face Blog",        "type": "rss", "url": "https://huggingface.co/blog/feed.xml",               "weight": 1.2, "category_hint": "模型"},
    {"name": "HuggingFace Daily Papers", "type": "rss", "url": "https://huggingface.co/papers/rss.xml",             "weight": 1.2, "category_hint": "模型"},
    {"name": "SemiAnalysis",             "type": "rss", "url": "https://www.semianalysis.com/feed",                  "weight": 1.2, "category_hint": "基础设施"},
    {"name": "Interconnects Blog",       "type": "rss", "url": "https://www.interconnects.ai/feed",                  "weight": 1.2, "category_hint": "模型"},
    {"name": "The Gradient",             "type": "rss", "url": "https://thegradient.pub/feed",                       "weight": 1.2, "category_hint": "模型"},
    {"name": "Berkeley AI Research",     "type": "rss", "url": "https://bair.berkeley.edu/blog/feed.xml",            "weight": 1.2, "category_hint": "模型"},
    {"name": "MIT Tech Review AI",       "type": "rss", "url": "https://www.technologyreview.com/feed/",             "weight": 1.2, "category_hint": "应用"},
    {"name": "ArXiv cs.AI",              "type": "rss", "url": "https://rss.arxiv.org/rss/cs.AI",                    "weight": 1.0, "category_hint": "模型"},
    {"name": "ArXiv cs.CL",              "type": "rss", "url": "https://rss.arxiv.org/rss/cs.CL",                    "weight": 1.0, "category_hint": "模型"},
    {"name": "ArXiv cs.LG",              "type": "rss", "url": "https://rss.arxiv.org/rss/cs.LG",                    "weight": 1.0, "category_hint": "模型"},
    {"name": "Scale AI Blog",            "type": "rss", "url": "https://scale.com/blog/feed",                        "weight": 1.2, "category_hint": "基础设施"},
    {"name": "Weights & Biases Blog",    "type": "rss", "url": "https://wandb.ai/site/rss.xml",                      "weight": 1.0, "category_hint": "基础设施"},

    # ========== 国际科技媒体 (weight 1.0) ==========
    {"name": "TechCrunch AI",            "type": "rss", "url": "https://techcrunch.com/category/artificial-intelligence/feed/", "weight": 1.0, "category_hint": "应用"},
    {"name": "VentureBeat AI",           "type": "rss", "url": "https://venturebeat.com/category/ai/feed/",          "weight": 1.0, "category_hint": "应用"},
    {"name": "The Verge AI",             "type": "rss", "url": "https://www.theverge.com/ai-artificial-intelligence/rss/index.xml", "weight": 1.0, "category_hint": "应用"},
    {"name": "The Information AI",       "type": "rss", "url": "https://www.theinformation.com/feed",                "weight": 1.2, "category_hint": "应用"},
    {"name": "Ars Technica AI",          "type": "rss", "url": "https://feeds.arstechnica.com/arstechnica/ai",        "weight": 1.0, "category_hint": "应用"},
    {"name": "Wired AI",                 "type": "rss", "url": "https://www.wired.com/feed/category/ai/latest/rss",  "weight": 1.0, "category_hint": "应用"},
    {"name": "ZDNet AI",                 "type": "rss", "url": "https://www.zdnet.com/topic/artificial-intelligence/rss.xml", "weight": 1.0, "category_hint": "应用"},

    # ========== 中国科技媒体 (weight 1.0) ==========
    {"name": "机器之心",                  "type": "rss", "url": "https://www.jiqizhixin.com/rss",                     "weight": 1.2, "category_hint": "模型"},
    {"name": "量子位",                    "type": "rss", "url": "https://www.qbitai.com/feed",                         "weight": 1.0, "category_hint": "应用"},
    {"name": "36氪 AI",                  "type": "rss", "url": "https://36kr.com/feed-ai",                            "weight": 1.0, "category_hint": "应用"},
    {"name": "新智元",                    "type": "rss", "url": "https://www.aiera.com.cn/feed",                       "weight": 1.0, "category_hint": "模型"},
    {"name": "InfoQ AI",                 "type": "rss", "url": "https://www.infoq.cn/feed",                            "weight": 1.0, "category_hint": "应用"},
    {"name": "CSDN AI",                  "type": "rss", "url": "https://blog.csdn.net/nav/ai/rss",                    "weight": 0.8, "category_hint": "应用"},
    {"name": "腾讯云社区 AI",             "type": "rss", "url": "https://cloud.tencent.com/developer/column/1774/rss", "weight": 1.0, "category_hint": "云"},

    # ========== 中国政策 (weight 1.0) ==========
    {"name": "工信部科技司",              "type": "rss", "url": "https://www.miit.gov.cn/rss/kjs.xml",                "weight": 1.2, "category_hint": "政策"},
    {"name": "网信办政策",                "type": "rss", "url": "https://www.cac.gov.cn/rss.xml",                      "weight": 1.2, "category_hint": "政策"},

    # ========== 聚合与社区 (weight 0.8-1.0) ==========
    {"name": "Hacker News (AI)",         "type": "rss", "url": "https://hnrss.org/frontpage?q=AI+OR+LLM+OR+GPT+OR+OpenAI", "weight": 0.8, "category_hint": "应用"},
    {"name": "Simon Willison's Blog",    "type": "rss", "url": "https://simonwillison.net/atom/everything/",          "weight": 1.0, "category_hint": "应用"},
    {"name": "Lilian Weng's Blog",       "type": "rss", "url": "https://lilianweng.github.io/feed.xml",               "weight": 1.2, "category_hint": "模型"},
    {"name": "Chip Huyen's Blog",        "type": "rss", "url": "https://huyenchip.com/feed.xml",                      "weight": 1.2, "category_hint": "基础设施"},
]

def main():
    session = SessionLocal()
    count = 0
    for src in SOURCES:
        exists = session.query(Source).filter_by(url=src["url"]).first()
        if exists:
            print(f"  跳过(已存在): {src['name']}")
            continue
        session.add(Source(**src))
        count += 1
        print(f"  写入: {src['name']} ({src['category_hint']}, w={src['weight']})")
    session.commit()
    session.close()
    print(f"\n完成: 新增 {count} 个源, 当前种子库共 {len(SOURCES)} 个")
