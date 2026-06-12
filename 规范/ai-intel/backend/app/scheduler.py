"""APScheduler 任务编排(MVP 单机够用, 量大后换 Celery)。
节奏: 抓取30min / 加工10min / 热度10min(与加工错开5min) / 日报 08:00
"""
import logging
from apscheduler.schedulers.background import BackgroundScheduler
from .db import SessionLocal
from .pipeline.fetch import fetch_all
from .pipeline.enrich import process_batch
from .pipeline.heat import refresh_heat

log = logging.getLogger("scheduler")

def _job(fn):
    def run():
        session = SessionLocal()
        try:
            fn(session)
        except Exception as e:
            log.exception("任务 %s 失败: %s", fn.__name__, e)
        finally:
            session.close()
    return run

def start() -> BackgroundScheduler:
    sched = BackgroundScheduler(timezone="Asia/Shanghai")
    sched.add_job(_job(fetch_all), "interval", minutes=30, id="fetch")
    sched.add_job(_job(process_batch), "interval", minutes=10, id="enrich")
    sched.add_job(_job(refresh_heat), "interval", minutes=10, id="heat",
                  jitter=120)
    # TODO(T6): 08:00 日报生成与推送
    sched.start()
    return sched
