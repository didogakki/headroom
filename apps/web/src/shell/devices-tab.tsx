import { useEffect, useId, useState } from "react";

import { api, type ApiToken } from "../api.ts";
import { KeyIcon } from "../icons.tsx";
import { Button } from "../ui/button.tsx";
import { CopyButton } from "../ui/copy-button.tsx";
import { ErrorNotice } from "../ui/error-notice.tsx";
import { Segmented } from "../ui/segmented.tsx";
import { Section } from "./settings-rows.tsx";
import { TokenList } from "./token-list.tsx";
import "./devices.css";

/** Agent tokens list in the Agents tab. */
const devicesOf = (tokens: readonly ApiToken[]): ApiToken[] =>
  tokens.filter((token) => token.kind === "device");

/** Keys live only in this mounted tab and are discarded when it closes. The parent remounts it when Demo Mode changes. */
export function DevicesTab() {
  const [tokens, setTokens] = useState<ApiToken[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [refresh, setRefresh] = useState(false);
  const [created, setCreated] = useState<{
    readonly name: string;
    readonly key: string;
    readonly mcpUrl: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const nameId = useId();
  const reload = async (): Promise<void> => {
    setError(null);
    try {
      setTokens(devicesOf((await api.tokens()).tokens));
    } catch {
      setError("Headroom 无法加载你的设备。");
    }
  };
  useEffect(() => {
    let active = true;
    void api
      .tokens()
      .then((result) => {
        if (active) setTokens(devicesOf(result.tokens));
        return undefined;
      })
      .catch(() => {
        if (active) setError("Headroom 无法加载你的设备。");
      });
    return () => {
      active = false;
    };
  }, []);
  const create = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const token = await api.createToken(name.trim(), refresh);
      setCreated({
        name: token.name ?? name.trim(),
        key: token.key,
        // Agents send the token as a bearer header to this server's read-only MCP endpoint.
        mcpUrl: token.mcpUrl ?? `${window.location.origin}/api/mcp`,
      });
      setName("");
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Headroom 无法创建令牌。");
    } finally {
      setBusy(false);
    }
  };
  const revoke = async (id: string): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    try {
      await api.revokeToken(id);
      await reload();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Headroom 无法撤销令牌。");
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Section title="新设备">
        {created === null ? (
          <form
            className="device-form"
            onSubmit={(event) => {
              event.preventDefault();
              void create();
            }}
          >
            <div className="device-head">
              <label htmlFor={nameId} className="sbody">
                <b>设备名称</b>
                <span className="muted">
                  {refresh
                    ? "令牌允许 Headroom for Mac 或 AI 助手读取此服务器，Mac 应用还可更改刷新间隔。"
                    : "令牌允许 Headroom for Mac 或 AI 助手读取此服务器。"}
                </span>
              </label>
              <Segmented
                label="访问权限"
                value={refresh ? "write" : "read"}
                options={[
                  { value: "read", label: "只读" },
                  { value: "write", label: "读写" },
                ]}
                onChange={(value) => setRefresh(value === "write")}
              />
            </div>
            <div className="device-create">
              <input
                id={nameId}
                value={name}
                maxLength={40}
                required
                placeholder="我的 Mac"
                onChange={(event) => setName(event.target.value)}
              />
              <Button type="submit" variant="primary" busy={busy} disabled={!name.trim()}>
                创建令牌
              </Button>
            </div>
          </form>
        ) : (
          <div className="device-key">
            <span className="sbody">
              <b>{created.name} 的令牌</b>
              <span className="muted">
                仅显示一次。请连同服务器地址粘贴到 Headroom for Mac，或连同下方的 MCP 地址提供给 AI
                助手。
              </span>
            </span>
            <div className="device-create">
              <div className="key-field">
                <code aria-label="令牌">{created.key}</code>
                <CopyButton value={created.key} label="复制令牌" size="sm" iconOnly />
              </div>
              <Button onClick={() => setCreated(null)}>完成</Button>
            </div>
            <div className="key-field">
              <code aria-label="MCP 地址">{created.mcpUrl}</code>
              <CopyButton value={created.mcpUrl} label="复制 MCP 地址" size="sm" iconOnly />
            </div>
          </div>
        )}
      </Section>
      <Section title="已连接设备">
        {error === null ? null : (
          <ErrorNotice inline onRetry={() => void reload()}>
            {error}
          </ErrorNotice>
        )}
        <TokenList
          tokens={tokens}
          busy={busy}
          unnamed="未命名设备"
          empty={{
            icon: <KeyIcon />,
            title: "尚无设备",
            body: "在上方创建令牌，然后在 Headroom for Mac 或 MCP 客户端中添加此服务器。",
          }}
          onRevoke={revoke}
        />
      </Section>
    </>
  );
}
