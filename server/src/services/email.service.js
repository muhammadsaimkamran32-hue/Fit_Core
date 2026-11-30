const nodemailer = require('nodemailer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const configured = !!(env.smtp.host && env.smtp.user && env.smtp.pass);
const transporter = configured
  ? nodemailer.createTransport({ host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465, auth: { user: env.smtp.user, pass: env.smtp.pass } })
  : null;

// Production mein SMTP zaroori hai. Development mein SMTP na ho to email terminal mein print hoti hai.
exports.sendMail = async ({ to, subject, html, text }) => {
  if (!transporter) {
    if (env.isProd) throw new ApiError(500, 'Email is not configured on the server.');
    console.log(`\n📧 [DEV EMAIL - SMTP not configured]\n   To: ${to}\n   Subject: ${subject}\n   ${text}\n`);
    return { delivered: false };
  }
  try {
    await transporter.sendMail({ from: env.smtp.from, to, subject, html, text });
    return { delivered: true };
  } catch (err) {
    console.error('Email send failed:', err.message);
    throw new ApiError(502, 'Could not send the email right now. Please try again in a moment.');
  }
};

exports.verifySmtp = async () => (transporter ? transporter.verify().then(() => true).catch((e) => { console.error('SMTP check failed:', e.message); return false; }) : false);

/* ---------- Templates ---------- */
// Admin (FITCORE, red) aur user (FitTrack, green) ke liye alag look
const THEMES = {
  admin: { brand: 'FITCORE', sub: 'OWNER CONSOLE', accent: '#F4284A', bg: '#0A0A0B', card: '#141416', border: 'rgba(244,40,74,.35)', ink: '#FFFFFF', text: '#F5F5F6', muted: '#A1A1A8', dim: '#6E6E76' },
  user: { brand: 'FitTrack', sub: '', accent: '#19E68C', bg: '#04090B', card: '#061418', border: 'rgba(25,230,140,.25)', ink: '#03130C', text: '#EAFBF4', muted: '#9BBDBA', dim: '#7FA39F' },
};

const layout = (t, title, body, footer) => `
<div style="background:${t.bg};padding:32px 12px;font-family:Poppins,Segoe UI,Arial,sans-serif;">
  <div style="max-width:520px;margin:auto;background:${t.card};border:1px solid ${t.border};border-radius:20px;padding:32px;color:${t.text};">
    <div style="font-size:20px;font-weight:800;letter-spacing:${t.sub ? '4px' : '0'};color:${t.accent};">${t.brand}</div>
    ${t.sub ? `<div style="font-size:10px;letter-spacing:4px;color:${t.muted};margin-bottom:18px;">${t.sub}</div>` : '<div style="height:18px"></div>'}
    <h2 style="margin:0 0 12px;font-size:20px;color:${t.text};">${title}</h2>
    ${body}
    <p style="margin:26px 0 0;font-size:12px;line-height:1.6;color:${t.dim};">${footer}</p>
  </div>
</div>`;

exports.otpEmail = ({ name, code, minutes }) => {
  const t = THEMES.admin;
  const boxes = code.split('').map((d) => `<td style="padding:0 3px;"><div style="width:44px;height:54px;line-height:54px;text-align:center;font-size:26px;font-weight:800;color:${t.text};background:#0F0F12;border:1px solid ${t.border};border-radius:12px;">${d}</div></td>`).join('');
  return {
    subject: `Your FITCORE sign-in code: ${code}`,
    text: `Hi ${name}, your FITCORE Owner Console sign-in code is ${code}. It expires in ${minutes} minutes. Never share this code with anyone.`,
    html: layout(t, 'Your sign-in code',
      `<p style="color:${t.muted};font-size:14px;line-height:1.6;margin:0 0 18px;">Hi ${name}, use this code to finish signing in to the Owner Console.</p>
       <table role="presentation" style="margin:0 0 18px;"><tr>${boxes}</tr></table>
       <p style="color:${t.muted};font-size:13px;margin:0;">This code expires in <b style="color:${t.text}">${minutes} minutes</b> and can be used once.</p>`,
      'Never share this code with anyone. FITCORE staff will never ask for it. If you did not try to sign in, change your password and tell the Owner right away.'),
  };
};

exports.resetPasswordEmail = ({ name, link, minutes }) => {
  const t = THEMES.user;
  return {
    subject: 'Reset your FitTrack password',
    text: `Hi ${name}, reset your password here (valid ${minutes} min): ${link}`,
    html: layout(t, 'Reset your password',
      `<p style="color:${t.muted};font-size:14px;line-height:1.6;margin:0 0 14px;">Hi ${name}, click the button below to choose a new password. This link works for ${minutes} minutes.</p>
       <a href="${link}" style="display:inline-block;background:${t.accent};color:${t.ink};font-weight:700;text-decoration:none;padding:12px 22px;border-radius:12px;">Reset password</a>`,
      'If you did not request this, you can safely ignore this email.'),
  };
};


exports.reminderEmail = ({ name, title, message, time }) => {
  const t = THEMES.user;
  return {
    subject: `Reminder: ${title}`,
    text: `Hi ${name}, ${title} (${time}). ${message}`,
    html: layout(t, title,
      `<p style="color:${t.muted};font-size:14px;line-height:1.6;margin:0 0 6px;">Hi ${name},</p>
       <p style="color:${t.text};font-size:16px;line-height:1.6;margin:0 0 14px;">${message}</p>
       <p style="color:${t.dim};font-size:13px;margin:0;">Scheduled for ${time}</p>`,
      'You turned on email for this reminder. You can change it anytime in FitTrack under Reminders.'),
  };
};



const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

exports.notificationEmail = ({ name, title, body }) => {
  const t = THEMES.user;
  return {
    subject: title,
    text: `Hi ${name}, ${title}. ${body}`,
    html: layout(t, esc(title),
      `<p style="color:${t.muted};font-size:14px;line-height:1.6;margin:0 0 14px;">Hi ${esc(name)},</p>
       <p style="color:${t.text};font-size:15px;line-height:1.6;margin:0;">${esc(body)}</p>`,
      'You get this email because you turned on "Email important alerts" in FitTrack Settings. You can turn it off anytime.'),
  };
};



const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Staff ne ticket par jawab diya
exports.supportReplyEmail = ({ name, code, subject, body, link }) => {
  const t = THEMES.user;
  return {
    subject: `Re: ${subject} [${code}]`,
    text: `Hi ${name}, our team replied to "${subject}" (${code}):\n\n${body}\n\nView the conversation: ${link}`,
    html: layout(t, `Reply on ${escapeHtml(code)}`,
      `<p style="color:${t.muted};font-size:14px;line-height:1.6;margin:0 0 12px;">Hi ${escapeHtml(name)}, our team replied to <b style="color:${t.text}">${escapeHtml(subject)}</b>:</p>
       <blockquote style="border-left:3px solid ${t.accent};margin:0 0 18px;padding:8px 14px;color:${t.text};font-size:14px;line-height:1.7;white-space:pre-wrap;">${escapeHtml(body)}</blockquote>
       <a href="${link}" style="display:inline-block;background:${t.accent};color:${t.ink};font-weight:700;text-decoration:none;padding:12px 22px;border-radius:12px;">View conversation</a>`,
      'You can reply from the Support page in FitTrack.'),
  };
};

// Website contact form wale visitor ko jawab
exports.contactReplyEmail = ({ name, body, original }) => {
  const t = THEMES.user;
  return {
    subject: 'Re: your message to FitTrack',
    text: `Hi ${name},\n\n${body}\n\n--- Your message ---\n${original}`,
    html: layout(t, 'Our reply',
      `<p style="color:${t.muted};font-size:14px;line-height:1.6;margin:0 0 12px;">Hi ${escapeHtml(name)},</p>
       <p style="color:${t.text};font-size:15px;line-height:1.7;margin:0 0 18px;white-space:pre-wrap;">${escapeHtml(body)}</p>
       <p style="color:${t.dim};font-size:12px;margin:0 0 4px;">Your message</p>
       <blockquote style="border-left:3px solid ${t.border};margin:0;padding:6px 12px;color:${t.muted};font-size:13px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(original)}</blockquote>`,
      'You can reply to this email if you need more help.'),
  };
};



exports.adminInviteEmail = ({ name, roleLabel, invitedBy, link, hours }) => {
  const t = THEMES.admin;
  return {
    subject: 'You have been invited to the FITCORE Owner Console',
    text: `Hi ${name}, ${invitedBy} invited you to join the FITCORE Owner Console as ${roleLabel}. Set your password here (valid ${hours} hours): ${link}`,
    html: layout(t, 'You are invited',
      `<p style="color:${t.muted};font-size:14px;line-height:1.6;margin:0 0 14px;">Hi ${escapeHtml(name)}, <b style="color:${t.text}">${escapeHtml(invitedBy)}</b> invited you to join the Owner Console as <b style="color:${t.text}">${escapeHtml(roleLabel)}</b>. Set your password to activate your account. This link works for ${hours} hours and can be used once.</p>
       <a href="${link}" style="display:inline-block;background:${t.accent};color:${t.ink};font-weight:700;text-decoration:none;padding:12px 22px;border-radius:12px;">Set up my account</a>`,
      'If you were not expecting this invite, you can ignore this email. Nobody can sign in without setting a password and confirming a code sent to this address.'),
  };
};