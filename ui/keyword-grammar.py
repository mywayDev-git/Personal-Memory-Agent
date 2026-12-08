"""Read a JSON batch from stdin; return grounded keyword candidates in browser UTF-16 offsets."""
import json
import sys
from itertools import groupby
from bisect import bisect_left
from kiwipiepy import Kiwi

NOUN = {"NNG", "NNP", "SL", "SH"}
STOP = {"오늘", "어제", "내일", "지난번", "이번", "예정", "계획", "오전", "오후"}
EMOTIONS = {"긴장", "불안", "피곤", "기쁘", "슬프", "속상", "행복", "지치", "즐겁", "걱정"}
MOVEMENT = {"가", "오", "이동", "떠나", "향하", "돌아가"}
TOOL_ACTION = {"자르", "쓰", "그리", "찍", "수리", "측정"}
NEG = {"안", "못", "않", "못하", "말"}


def analyze(kiwi, body):
    offsets = [0]
    for char in body:
        offsets.append(offsets[-1] + (2 if ord(char) > 65535 else 1))
    rows = {}

    def segment(role, start, end):
        return dict(role=role, start=offsets[start], end=offsets[end], quote=body[start:end])

    def add(label, kind, parts, state=None):
        start, end = parts[0]["start"], parts[-1]["end"]
        if len(label) > 64 or end - start > 160:
            return
        key = kind, label
        row = rows.setdefault(key, dict(label=label, kind=kind, spans=[]))
        # Use code point indices for slicing, UTF-16 indices for browser highlighting.
        span = dict(start=start, end=end, quote=body[bisect_left(offsets,start):bisect_left(offsets,end)], parts=parts)
        if state:
            span["state"] = state
        if not row["spans"] or row["spans"][-1] != span:
            row["spans"].append(span)

    for _, sentence in groupby(kiwi.tokenize(body), key=lambda t:t.sent_position):
        words = [list(g) for _,g in groupby(sentence, key=lambda t:t.word_position)]
        obj = None
        prefix = []
        modifier = None
        i = 0
        while i < len(words):
            word = words[i]
            i += 1
            tokens = [t for t in word if not t.tag.startswith("S") or t.tag in NOUN]
            if not tokens:
                prefix = []; obj = modifier = None
                continue
            first, last = tokens[0], tokens[-1]
            start, end = first.start, last.start + last.len
            forms = [t.form for t in tokens]
            pred = next((t for t in tokens if t.tag.split("-")[0] in {"VV","VA","XSV","XSA"}), None)
            nouns = [t for t in tokens if t.tag in NOUN]
            if pred:
                stem = (nouns[-1].form if pred.tag.startswith("X") and nouns else pred.form)
                emotion = stem in EMOTIONS
                state = "미수행" if modifier and modifier[0] in NEG else None
                parts = []
                if obj and not emotion:
                    parts.append(obj[1])
                if modifier:
                    parts.append(modifier[1])
                parts.append(segment("상태" if emotion else "서술어",start,end))
                # Match only grammatical continuations of this predicate.
                if i < len(words):
                    nxt = words[i]
                    continuation = nxt[0].form
                    neg = "지" in forms and continuation in NEG
                    planned = any(t.tag=="ETM" and t.form in {"ᆯ","을"} for t in tokens) and continuation in {"예정","계획"}
                    if neg or planned:
                        tail = [t for t in nxt if not t.tag.startswith("S")]
                        parts.append(segment("부정" if neg else "예정",tail[0].start,tail[-1].start+tail[-1].len))
                        state = "미수행" if neg else "예정"
                        i += 1
                if any(t.tag=="EC" and t.form.endswith(("다고","라고","냐고","자고")) for t in tokens):
                    state="인용·전언"
                elif any(t.tag=="EC" and t.form.endswith("면") for t in tokens):
                    state="조건"
                elif any(t.tag=="EF" and t.form.endswith(("니","나요","까")) for t in tokens) or any(t.form=="?" for t in word):
                    state="질문"
                if emotion and state=="미수행":
                    state="부정"
                if state is None and modifier and modifier[0] in {"덜","더","매우"}:
                    state=modifier[0]
                if state is None and any(t.tag=="EP" and t.form in {"었","았"} for t in tokens):
                    state="과거 서술"
                action = {"고치":"수정","찍":"촬영","읽":"읽기","먹":"먹기"}.get(stem,stem if pred.tag.startswith("X") else stem+"다")
                if not emotion and stem=="찍" and obj and "사진" not in obj[0] and "영상" not in obj[0]:
                    action="찍다"
                label = stem if emotion else ((obj[0]+" ") if obj else "")+action
                add(label,"감정·상태" if emotion else "활동",parts,state)
                obj=modifier=None; prefix=[]
                continue
            if first.tag=="MAG" and first.form in NEG|{"덜","더","매우","다시"}:
                modifier=(first.form,segment("부정" if first.form in NEG else "수식",start,end))
                continue
            if not nouns or first.tag not in NOUN:
                prefix=[]
                continue
            name = body[nouns[0].start:nouns[-1].start+nouns[-1].len]
            if name in STOP:
                prefix=[]
                continue
            particle=next((t for t in tokens if t.tag.startswith("J")),None)
            role="명사구"; kind="주제"
            nextforms={t.form for w in words[i:i+2] for t in w}
            if particle:
                if particle.tag=="JKO": role="대상"
                elif particle.form=="에서": role="장소"; kind="장소"
                elif particle.form in {"와","과","랑","이랑"}: role="동반·나열"
                elif particle.form in {"로","으로"} and nextforms & MOVEMENT: role="방향";kind="장소"
                elif particle.form in {"로","으로"} and nextforms & TOOL_ACTION: role="수단";kind="도구"
            prefix=(prefix+[start])[-3:]
            label=body[prefix[0]:nouns[-1].start+nouns[-1].len]
            part=segment(role,prefix[0],end)
            add(label,kind,[part])
            if role=="대상": obj=(label,part)
            if particle: prefix=[]
    return list(rows.values())


if __name__ == "__main__":
    kiwi = Kiwi(num_workers=1)
    print(json.dumps([analyze(kiwi, text) for text in json.load(sys.stdin)], ensure_ascii=False))
