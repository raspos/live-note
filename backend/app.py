import re
from pathlib import Path
from flask import Flask, request, jsonify, send_file
from youtube_transcript_api import YouTubeTranscriptApi, RequestBlocked, IpBlocked, TranscriptsDisabled, NoTranscriptFound, VideoUnavailable, YouTubeTranscriptApiException
import requests
app=Flask(__name__)
app.config["MAX_CONTENT_LENGTH"]=4096
@app.after_request
def cors(r):
    if request.headers.get("Origin")=="https://raspos.github.io":
        r.headers["Access-Control-Allow-Origin"]="https://raspos.github.io"
        r.headers["Access-Control-Allow-Headers"]="Content-Type"
        r.headers["Access-Control-Allow-Methods"]="GET, POST, OPTIONS"
        r.headers["Vary"]="Origin"
    return r
class TimedSession(requests.Session):
    def request(self,*a,**kw):
        kw.setdefault("timeout",15)
        return super().request(*a,**kw)
@app.get("/")
def index():
    return send_file(Path(__file__).resolve().parent.parent/"index.html")
@app.get("/api/health")
def health():
    return jsonify(ok=True,mode="existing-captions")
def err(code,message,status):
    return jsonify(ok=False,code=code,message=message),status
@app.post("/api/transcript")
def transcript():
    d=request.get_json(silent=True)
    if not isinstance(d,dict):
        return err("invalid","유효한 영상 ID가 필요합니다.",400)
    ident=d.get("id")
    if not isinstance(ident,str) or not re.fullmatch(r"[A-Za-z0-9_-]{11}",ident):
        return err("invalid","유효한 영상 ID가 필요합니다.",400)
    lang=d.get("lang")
    if lang not in ("ko","en","ja","zh"):
        lang="ko"
    try:
        with TimedSession() as session:
            tracks=list(YouTubeTranscriptApi(http_client=session).list(ident))
            matching=[t for t in tracks if t.language_code==lang or t.language_code.startswith(lang+"-")]
            if not matching:
                return jsonify(ok=False,code="language_unavailable",message="선택한 언어의 자막이 없습니다.",languages=sorted({t.language_code for t in tracks})),404
            track=next((t for t in matching if not t.is_generated),matching[0])
            rows=[{"text":r.text,"start":r.start,"duration":r.duration} for r in track.fetch()]
        if not rows:
            return err("empty","가져올 자막이 없습니다.",404)
        return jsonify(ok=True,language=track.language_code,generated=track.is_generated,segments=rows)
    except (RequestBlocked,IpBlocked):
        return err("blocked","유튜브가 서버 요청을 차단했습니다. 직접 자막 붙여넣기를 이용하세요.",503)
    except (TranscriptsDisabled,NoTranscriptFound):
        return err("no_captions","공개된 자막이 없습니다.",404)
    except VideoUnavailable:
        return err("unavailable","영상에 접근할 수 없습니다.",404)
    except (YouTubeTranscriptApiException,requests.RequestException):
        return err("upstream","자막 요청 실패. 생중계 및 제한된 영상은 지원되지 않을 수 있습니다.",502)
