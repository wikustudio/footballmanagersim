import { createClient } from '@supabase/supabase-js';

const FEEDBACK_RECIPIENT_EMAIL = 'kuehnewilly@gmail.com';
const DEFAULT_SUPABASE_URL = 'https://grrhlhhinmjglnvmmbzb.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdycmhsaGhpbm1qZ2xudm1tYnpiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc1MDM3ODYsImV4cCI6MjEwMzA3OTc4Nn0.rqONT4AeXhmFNL-r9nrMc7V35cSDloCiELILkk1roYY';

export const handler = async (event: any) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS'
      },
      body: ''
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

const STRICT_EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const stripHeaderBreaks = (val: unknown, maxLen: number): string =>
  String(val ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);

  try {
    const body = JSON.parse(event.body || '{}');
    const { type, subject, title, description, contactEmail, diagnostics, crashReport, crashLogs } = body || {};

    const reportTypeLabel = type === 'feature' ? 'Feature Request' : 'Bug / Crash Report';
    const safeTitle = stripHeaderBreaks(title || 'Untitled Report', 160) || 'Untitled Report';
    const emailSubject = stripHeaderBreaks(subject || `[FMS v3.5 ${reportTypeLabel}] ${safeTitle}`, 200);
    const safeDescription = String(description || '(No additional details provided)').slice(0, 4000);
    const safeDiagnostics = String(diagnostics || '(No diagnostics attached)').slice(0, 8000);
    const rawContact = stripHeaderBreaks(contactEmail || '', 120);
    const safeContactEmail = STRICT_EMAIL_RE.test(rawContact) ? rawContact : undefined;
    const submittedAt = new Date().toISOString();

    const crashSummary = crashReport && typeof crashReport === 'object'
      ? `${stripHeaderBreaks(crashReport.context || 'Crash', 80)}: ${stripHeaderBreaks(crashReport.message || 'Unknown error', 300)}${
          crashReport.clubName ? ` (${stripHeaderBreaks(crashReport.clubName, 60)}, Tier ${Number(crashReport.tier) || 0}, Year ${Number(crashReport.year) || 0}, Phase: ${stripHeaderBreaks(crashReport.seasonPhase || '', 30)})` : ''
        }${crashReport.stack ? `\n\nStack:\n${String(crashReport.stack).slice(0, 4000)}` : ''}`.slice(0, 6000)
      : 'None';

    console.log(`[Feedback Report Routed to ${FEEDBACK_RECIPIENT_EMAIL}]:`, {
      to: FEEDBACK_RECIPIENT_EMAIL,
      type: reportTypeLabel,
      subject: emailSubject,
      title: safeTitle,
      contactEmail: safeContactEmail || 'anonymous',
      crashCount: Array.isArray(crashLogs) ? Math.min(crashLogs.length, 100) : (crashReport ? 1 : 0),
      timestamp: submittedAt
    });

    // 1. Store in Supabase `feedback_reports` table
    let supabaseSaved = false;
    try {
      const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
      const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
      const supabase = createClient(supabaseUrl, supabaseKey);

      const { error } = await supabase.from('feedback_reports').insert({
        report_type: type === 'feature' ? 'feature' : 'bug',
        subject: emailSubject,
        title: safeTitle,
        description: safeDescription,
        contact_email: safeContactEmail || 'anonymous',
        diagnostics: safeDiagnostics,
        crash_summary: crashSummary,
        crash_report: crashReport || null,
        recipient_email: FEEDBACK_RECIPIENT_EMAIL,
        created_at: submittedAt
      });
      supabaseSaved = !error;
      if (error) {
        console.warn('Supabase feedback_reports insert warning:', error.message);
      }
    } catch (sbErr) {
      console.warn('Supabase feedback_reports exception:', sbErr);
    }

    // 2. Attempt email delivery (Resend if RESEND_API_KEY is present, plus FormSubmit fallback)
    let emailDelivered = false;
    const resendApiKey = process.env.RESEND_API_KEY;
    if (resendApiKey) {
      try {
        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: 'Football Manager Sim <onboarding@resend.dev>',
            to: [FEEDBACK_RECIPIENT_EMAIL],
            reply_to: safeContactEmail,
            subject: emailSubject,
            text: [
              `Report Type: ${reportTypeLabel}`,
              `Title: ${safeTitle}`,
              `User Email: ${safeContactEmail || 'anonymous'}`,
              `Timestamp: ${submittedAt}`,
              '',
              '--- DESCRIPTION ---',
              safeDescription,
              '',
              '--- DIAGNOSTICS ---',
              safeDiagnostics,
              '',
              '--- CRASH DETAILS ---',
              crashSummary
            ].join('\n')
          })
        });
        emailDelivered = resendRes.ok;
      } catch (resendErr) {
        console.warn('Resend email warning:', resendErr);
      }
    }

    if (!emailDelivered) {
      try {
        const originHeader = 'https://footballmanagersim.com';
        const refererHeader = `${originHeader}/`;

        const formSubmitPayload: Record<string, string> = {
          _subject: emailSubject,
          _template: 'table',
          _captcha: 'false',
          Report_Type: reportTypeLabel,
          Summary: safeTitle,
          User_Email: safeContactEmail || 'anonymous',
          Description: safeDescription,
          Diagnostics: safeDiagnostics,
          Crash_Details: crashSummary,
          Timestamp: submittedAt
        };
        if (safeContactEmail) {
          formSubmitPayload._replyto = safeContactEmail;
        }

        const relayRes = await fetch(`https://formsubmit.co/ajax/${FEEDBACK_RECIPIENT_EMAIL}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Origin': originHeader,
            'Referer': refererHeader,
            'User-Agent': 'Mozilla/5.0 (compatible; FootballManagerSim/3.5)'
          },
          body: JSON.stringify(formSubmitPayload)
        });

        emailDelivered = relayRes.ok;
      } catch (relayErr) {
        console.warn('FormSubmit relay warning:', relayErr);
      }
    }

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({ ok: true, supabaseSaved, delivered: emailDelivered })
    };
  } catch (err: any) {
    console.error('Error recording feedback:', err);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Failed to record feedback' })
    };
  }
};
