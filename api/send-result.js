/**
 * POST /api/send-result
 * 응시 결과 요약을 이메일로 발송합니다.
 *
 * 환경변수
 *  - RESEND_API_KEY            : Resend 로 발송 (권장)
 *  - RESULT_FROM_EMAIL         : 보내는 사람 주소 (Resend 도메인 인증 주소. 기본 onboarding@resend.dev)
 *  - SMTP_HOST / SMTP_PORT     : Gmail 이면 smtp.gmail.com / 465
 *  - SMTP_USER / SMTP_PASS     : Gmail 주소 + 앱 비밀번호(2단계 인증 필요)
 *  - RESULT_TO_OVERRIDE        : (선택) 테스트용 - 모든 메일을 이 주소로만 보냄
 *
 * 키가 하나도 없으면 에러로 죽지 않고 { ok:false, reason:"mail_not_configured", previewHtml } 를 돌려줍니다.
 */

const MAX_BODY_BYTES = 220 * 1024;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 6;
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > RATE_MAX;
}

function isEmail(v) {
  return typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/** 메일에 넣을 HTML 은 우리가 만든 리포트지만, 외부 입력이 섞일 수 있으므로 위험한 부분을 제거합니다. */
function sanitizeHtml(html) {
  if (typeof html !== 'string') return '';
  let out = html.slice(0, MAX_BODY_BYTES);
  out = out.replace(/<\s*(script|iframe|object|embed|link|meta|style)[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  out = out.replace(/<\s*(script|iframe|object|embed|link|meta|style)[^>]*>/gi, '');
  out = out.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  out = out.replace(/(href|src)\s*=\s*("|')?\s*javascript:[^"'\s>]*/gi, '$1="#"');
  out = out.replace(/expression\s*\(/gi, '');
  return out;
}

function buildHtml(p) {
  const domains = Array.isArray(p.domains) ? p.domains.slice(0, 8) : [];
  const rows = domains.map((d) => {
    const acc = Math.round((Number(d.accuracy) || 0) * 100);
    return `<tr>
      <td style="padding:8px 10px;border-bottom:1px solid #eef0f6;">${esc(d.name)}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #eef0f6;text-align:center;">${Number(d.correct) || 0}/${Number(d.total) || 0}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #eef0f6;text-align:center;font-weight:700;">${acc}%</td>
      <td style="padding:8px 10px;border-bottom:1px solid #eef0f6;text-align:center;color:#64748b;">${Number(d.avgSec) || 0}초</td>
    </tr>`;
  }).join('');

  const weak = (Array.isArray(p.weakAreas) ? p.weakAreas.slice(0, 3) : []).map((w) => `
    <div style="margin:10px 0 0;padding:12px 14px;background:#f8f7ff;border-left:3px solid #4f46e5;border-radius:6px;">
      <div style="font-weight:700;color:#312e81;font-size:14px;">${esc(w.headline || w.name)}</div>
      ${w.how ? `<div style="margin-top:6px;color:#475569;font-size:13px;line-height:1.6;">${esc(w.how)}</div>` : ''}
    </div>`).join('');

  const score = Number(p.score) || 0;
  const total = Number(p.total) || 0;
  const correct = Number(p.correct) || 0;

  return `<div style="font-family:-apple-system,'Malgun Gothic',sans-serif;max-width:600px;margin:0 auto;background:#fff;color:#0f172a;">
  <div style="padding:26px 24px 18px;background:linear-gradient(135deg,#4f46e5,#0ea5e9);color:#fff;">
    <div style="font-size:12px;letter-spacing:2px;opacity:.85;">IQ LAB · 추리 테스트</div>
    <div style="font-size:22px;font-weight:800;margin-top:6px;">${p.name ? esc(p.name) + ' 님의 ' : ''}결과 리포트</div>
    <div style="font-size:13px;opacity:.9;margin-top:6px;">${esc(p.modeLabel || (p.mode === 'quick' ? '빠른 테스트 10문항' : '정식 테스트 15문항'))}</div>
  </div>
  <div style="padding:20px 24px;">
    <table style="width:100%;border-collapse:collapse;"><tr>
      <td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;color:#4f46e5;">${score}</div><div style="font-size:12px;color:#64748b;">종합 점수</div></td>
      <td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;">${correct}/${total}</div><div style="font-size:12px;color:#64748b;">정답</div></td>
      <td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;">${Number(p.estimatedIndex) || '-'}</div><div style="font-size:12px;color:#64748b;">추정 지수</div></td>
    </tr></table>
    ${rows ? `<h3 style="font-size:15px;margin:22px 0 8px;">5대 영역 성과</h3>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <tr style="background:#f8fafc;color:#64748b;">
        <th style="padding:8px 10px;text-align:left;">영역</th><th style="padding:8px;">정답</th>
        <th style="padding:8px;">정답률</th><th style="padding:8px;">평균 시간</th>
      </tr>${rows}</table>` : ''}
    <h3 style="font-size:15px;margin:22px 0 4px;">약점 집중 진단</h3>
    ${weak || '<p style="font-size:13px;color:#64748b;">뚜렷한 약점 영역이 없습니다.</p>'}
    <p style="font-size:12px;color:#94a3b8;line-height:1.7;margin-top:22px;">
      이 리포트는 연습용 추리 테스트 결과이며 공식 멘사 검사나 지능검사가 아닙니다.
      추정 지수는 정답률과 풀이 시간을 바탕으로 한 참고 수치입니다.
    </p>
  </div>
</div>`;
}

async function sendWithResend({ to, subject, html }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESULT_FROM_EMAIL || 'IQ LAB <onboarding@resend.dev>';
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('resend: ' + (data.message || r.status));
  return { provider: 'resend', id: data.id };
}

async function sendWithSmtp({ to, subject, html }) {
  const nodemailer = require('nodemailer');
  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const info = await transporter.sendMail({
    from: `"IQ LAB" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html,
  });
  return { provider: 'smtp', id: info.messageId };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, reason: 'method_not_allowed' });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = null; }
  }
  if (!body || typeof body !== 'object') {
    res.status(400).json({ ok: false, reason: 'bad_request' });
    return;
  }
  if (JSON.stringify(body).length > MAX_BODY_BYTES) {
    res.status(413).json({ ok: false, reason: 'too_large' });
    return;
  }

  const email = String(body.email || '').trim();
  if (!isEmail(email)) {
    res.status(400).json({ ok: false, reason: 'invalid_email' });
    return;
  }

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (rateLimited(ip)) {
    res.status(429).json({ ok: false, reason: 'rate_limited' });
    return;
  }

  const html = sanitizeHtml(body.reportHtml) || buildHtml(body);
  const subject = `[IQ LAB] ${body.name ? String(body.name).slice(0, 20) + ' 님 ' : ''}추리 테스트 결과 · ${Number(body.score) || 0}점`;
  const to = process.env.RESULT_TO_OVERRIDE || email;

  const hasResend = !!process.env.RESEND_API_KEY;
  const hasSmtp = !!(process.env.SMTP_USER && process.env.SMTP_PASS);

  if (!hasResend && !hasSmtp) {
    res.status(200).json({
      ok: false,
      reason: 'mail_not_configured',
      message: '메일 발송 키가 아직 연결되지 않았습니다. 미리보기로 리포트를 확인할 수 있습니다.',
      previewHtml: html,
    });
    return;
  }

  try {
    let result;
    if (hasResend) {
      result = await sendWithResend({ to, subject, html });
    } else {
      result = await sendWithSmtp({ to, subject, html });
    }
    res.status(200).json({ ok: true, provider: result.provider, id: result.id || null, to });
  } catch (err) {
    console.error('[send-result]', err && err.message);
    res.status(502).json({
      ok: false,
      reason: 'send_failed',
      message: '메일 발송에 실패했습니다.',
      previewHtml: html,
    });
  }
};
