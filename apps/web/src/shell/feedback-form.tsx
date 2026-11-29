import { type FormEvent, type KeyboardEvent, useId, useState } from "react";

import { feedbackMaxLength } from "@headroom/core/contracts";

import { api, ApiError, demoRefusal, isDemoRefusal } from "../api.ts";
import { Button } from "../ui/button.tsx";
import { DrawnCheck } from "../ui/drawn-check.tsx";
import { Section } from "./settings-rows.tsx";
import "./feedback-form.css";

/** The count appears only once a message gets close to the limit. */
const countFrom = 1800;

function failureText(cause: unknown): string {
  if (cause instanceof ApiError && cause.code === "feedback_unavailable") {
    return "此版本无法发送反馈。";
  }
  if (cause instanceof ApiError && cause.code === "feedback_too_soon") {
    return "请稍后再发送。";
  }
  if (isDemoRefusal(cause)) return demoRefusal;
  return "发送失败，请重试。";
}

function Sent(props: { readonly onAgain: () => void }) {
  return (
    <output className="fb-sent">
      <span className="fb-sent-mark">
        <DrawnCheck />
      </span>
      <b>感谢你的反馈</b>
      <span className="muted">反馈已发送给维护者。</span>
      <Button variant="quiet" size="sm" onClick={props.onAgain}>
        再发一条
      </Button>
    </output>
  );
}

/** A message to the maintainer. No contact details: it goes out anonymously with the Headroom version. */
export function FeedbackForm() {
  const id = useId();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = message.trim();

  const send = async (): Promise<void> => {
    if (trimmed === "" || sending) return;
    setSending(true);
    setError(null);
    try {
      await api.sendFeedback(trimmed);
      setMessage("");
      setSent(true);
    } catch (cause) {
      setError(failureText(cause));
    } finally {
      setSending(false);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void send();
  };
  const shortcut = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void send();
    }
  };

  return (
    <Section title="反馈">
      <p className="fb-lead">告诉维护者哪些功能好用、遇到了什么问题，或希望新增什么。</p>
      {sent ? (
        <Sent onAgain={() => setSent(false)} />
      ) : (
        <form className="fb-card" onSubmit={submit}>
          <label className="sr" htmlFor={id}>
            反馈
          </label>
          <textarea
            id={id}
            value={message}
            maxLength={feedbackMaxLength}
            rows={6}
            placeholder="例如，希望钱包显示每月合计…"
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={shortcut}
            aria-invalid={error !== null}
          />
          <div className="fb-bar">
            <span className="fb-meta">反馈将随版本号匿名发送。</span>
            {message.length >= countFrom ? (
              <span
                className="fb-count"
                data-full={message.length >= feedbackMaxLength || undefined}
              >
                {feedbackMaxLength - message.length}
              </span>
            ) : null}
            <Button
              type="submit"
              variant="primary"
              size="sm"
              busy={sending}
              busyLabel="正在发送"
              disabled={trimmed === ""}
            >
              发送
            </Button>
          </div>
        </form>
      )}
      {error === null ? null : (
        <p className="fb-error" role="alert">
          {error}
        </p>
      )}
    </Section>
  );
}
