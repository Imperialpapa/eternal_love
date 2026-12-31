"use client";

import React, { useEffect, useState } from "react";
import { Copy, Share2, TabletSmartphone } from "lucide-react";
import { JoinForm } from "@/components/couple/JoinForm";
import { SyncStatusLabel } from "@/components/couple/SyncStatusLabel";
import { useServerAction } from "@/components/couple/use-server-action";
import { BASE_PATH } from "@/lib/browser";
import { plural, t } from "@/lib/language";
import { isSampleSpace } from "@/lib/seed-data";
import { getMissingPhotoKeys } from "@/lib/storage";
import { useAppStore } from "@/lib/store";
import { createInvite, removeDevices, type Invite } from "@/lib/sync/api";
import { useSyncStatus } from "@/lib/sync/status";
import type { UserProfile } from "@/types/domain";

/** 설정 화면에서 두 휴대폰을 연결하고, 연결된 기기를 관리하는 카드 */
export function ConnectSection() {
  const { state } = useAppStore();
  return (
    <section className="card-surface p-6 space-y-4">
      <div className="flex items-center gap-2">
        <TabletSmartphone className="h-5 w-5 shrink-0 text-rosewood-500" />
        <h2 className="text-base font-bold text-warmgray-900">
          {t("두 휴대폰 연결", "Connect two phones")}
        </h2>
      </div>
      {state.sync ? <Connected /> : <NotConnected />}
    </section>
  );
}

function Problem({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="text-xs leading-relaxed text-rosewood-700">
      {children}
    </p>
  );
}

function NotConnected() {
  const { state, createSpace } = useAppStore();
  const { busy, problem, run } = useServerAction();

  return (
    <>
      <p className="text-xs leading-relaxed text-warmgray-600">
        {t(
          "연결하면 두 사람이 각자의 휴대폰에서 같은 기록을 보고 쓸 수 있어요. 지금 이 휴대폰은 누구의 것인가요?",
          "Once connected, you both see and write the same records on your own phones. Whose phone is this?"
        )}
      </p>
      <div className="space-y-2">
        {state.users.map((user) => (
          <button
            key={user.id}
            type="button"
            disabled={busy}
            onClick={() => run(() => createSpace(user.id))}
            className="btn-primary w-full"
          >
            {user.avatarEmoji}{" "}
            {t(`${user.nickname}의 휴대폰`, `${user.nickname}'s phone`)}
          </button>
        ))}
      </div>
      {problem && <Problem>{problem.describe()}</Problem>}
      {isSampleSpace(state) && (
        <p className="text-xs leading-relaxed text-amber-700">
          {t(
            "지금은 샘플 기록이 들어 있어서, 연결하면 샘플도 함께 공유돼요.",
            "You're using the sample, so its records will be shared too."
          )}
        </p>
      )}
      <p className="rounded-2xl bg-cream-100/70 p-3 text-xs leading-relaxed text-warmgray-600">
        {t(
          "연결하면 기록과 사진이 이 앱의 Supabase 서버에도 저장되고, 서버를 관리하는 사람은 그 내용을 볼 수 있어요. '나만 보기' 기록은 보내지 않아요.",
          "Once connected, records and photos are also stored on this app's Supabase server, and whoever runs the server can read them. “Only me” records are never sent."
        )}
      </p>
      <div className="space-y-3 border-t border-cream-200 pt-4">
        <h3 className="text-sm font-bold text-warmgray-900">
          {t("초대 코드를 받았나요?", "Got an invite code?")}
        </h3>
        <JoinForm />
      </div>
    </>
  );
}

function Connected() {
  const { state, currentUser, partnerUser, syncNow } = useAppStore();
  const syncStatus = useSyncStatus();
  const { busy, problem, run } = useServerAction();
  // 연결한 직후에는 기기 수를 아직 받지 못했지만, 적어도 이 기기는 있다.
  const countOf = ({ id }: UserProfile) =>
    state.sync?.devices[id] ?? (id === currentUser.id ? 1 : 0);
  // 초대한 사람의 기기 수가 늘면 연결된 것이므로 초대 코드를 치운다.
  const [invited, setInvited] = useState({ person: partnerUser, count: 0 });
  const isWaiting = countOf(invited.person) === invited.count;

  if (syncStatus.kind === "lost") return <Lost />;

  const handleRemove = (person: UserProfile) => {
    const question =
      person.id === currentUser.id
        ? t(
            "이 기기만 남기고 내 다른 기기의 연결을 모두 끊을까요?\n끊은 기기에 이미 있는 기록은 지워지지 않아요.",
            "Disconnect all your other devices and keep only this one?\nRecords already on them won't be deleted."
          )
        : t(
            `${person.nickname}님의 기기를 모두 끊을까요?\n끊은 기기에 이미 있는 기록은 지워지지 않아요. 다시 연결하려면 새 초대 코드가 필요해요.`,
            `Disconnect all of ${person.nickname}'s devices?\nRecords already on them won't be deleted. Reconnecting needs a new invite code.`
          );
    if (!window.confirm(question)) return;
    void run(async () => {
      await removeDevices(person.id);
      setInvited({ person: partnerUser, count: 0 });
      syncNow();
    });
  };

  return (
    <>
      <div className="flex items-start justify-between gap-3 rounded-2xl bg-cream-100/70 p-3 text-xs">
        <div role="status" className="space-y-1 leading-relaxed text-warmgray-700">
          <p className="font-semibold">
            <SyncStatusLabel />
          </p>
          {syncStatus.describe && <p>{syncStatus.describe()}</p>}
          {syncStatus.kind === "offline" && (
            <p>
              {t(
                "그동안 쓴 기록은 이 기기에 저장되고, 연결되면 저절로 보내요. 인터넷이 되는데도 계속 이러면 서버가 쉬고 있을 수 있어요. 일주일 넘게 쓰지 않으면 Supabase가 멈추니, 관리 화면에서 다시 켜 주세요.",
                "What you write is saved on this device and sent once you're back online. If this lasts although you're online, the server may be paused: Supabase stops after about a week without use. Resume it in the Supabase dashboard."
              )}
            </p>
          )}
        </div>
        {(syncStatus.kind === "offline" || syncStatus.kind === "error") && (
          <button
            type="button"
            onClick={syncNow}
            className="shrink-0 font-semibold text-rosewood-600 hover:underline"
          >
            {t("다시 시도", "Try again")}
          </button>
        )}
      </div>

      <ul className="space-y-2">
        {[currentUser, partnerUser].map((person) => {
          const count = countOf(person);
          const isMe = person.id === currentUser.id;
          return (
            <li
              key={person.id}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-2xl border border-cream-200 px-3.5 py-2.5 text-xs"
            >
              <span className="font-semibold text-warmgray-900">
                {person.avatarEmoji} {person.nickname}
                {isMe && t(" (나)", " (me)")}
                {" · "}
                <span className="whitespace-nowrap font-normal text-warmgray-500">
                  {count > 0
                    ? t(`기기 ${count}대`, plural(count, "device"))
                    : t("아직 연결 안 됨", "Not connected yet")}
                </span>
              </span>
              <span className="flex gap-3 font-semibold">
                {count > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setInvited({ person, count })}
                    className="py-1 text-rosewood-600 hover:underline"
                  >
                    {t("기기 추가", "Add device")}
                  </button>
                )}
                {count > (isMe ? 1 : 0) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRemove(person)}
                    className="py-1 text-warmgray-500 hover:underline"
                  >
                    {isMe
                      ? t("다른 기기 끊기", "Remove others")
                      : t("끊기", "Remove")}
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {problem && <Problem>{problem.describe()}</Problem>}

      {isWaiting && <InviteBox key={invited.person.id} person={invited.person} />}

      <LeaveButton />
    </>
  );
}

/** "ABCDEFGH" → "ABCD-EFGH" */
const formatCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

function getInviteText(code: string): string {
  const address = `${window.location.origin}${BASE_PATH}/`;
  return t(
    `OUR DAYS에서 우리 기록을 함께 써요 💌\n\n1. 아래 주소를 Safari나 Chrome에서 열고, 홈 화면에 추가한 뒤 그 아이콘으로 여세요.\n${address}\n\n2. '초대 코드를 받았나요?'에 이 코드를 넣으세요. 24시간 안에 기기 한 대에서만 쓸 수 있어요.\n${code}`,
    `Let's write our story together in OUR DAYS 💌\n\n1. Open this address in Safari or Chrome, add it to your Home Screen, and open it from the new icon.\n${address}\n\n2. Enter this code under “Got an invite code?”. It works on one device, within 24 hours.\n${code}`
  );
}

function InviteBox({ person }: { person: UserProfile }) {
  const { currentUser } = useAppStore();
  const { busy, problem, run } = useServerAction();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [copied, setCopied] = useState(false);
  const isMe = person.id === currentUser.id;

  const load = (renew: boolean) =>
    run(async () => {
      setInvite(await createInvite(person.id, renew));
      setCopied(false);
    });
  // 아직 쓰지 않은 코드가 있으면 서버가 같은 코드를 다시 준다.
  useEffect(() => {
    void load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!invite) {
    return (
      <div className="rounded-2xl border border-dashed border-rosewood-200 p-4 text-center text-xs text-warmgray-500">
        {problem ? (
          <>
            <Problem>{problem.describe()}</Problem>
            <button
              type="button"
              disabled={busy}
              onClick={() => load(false)}
              className="mt-2 font-semibold text-rosewood-600 hover:underline"
            >
              {t("초대 코드 다시 만들기", "Try making a code again")}
            </button>
          </>
        ) : (
          t("초대 코드를 만드는 중…", "Making an invite code…")
        )}
      </div>
    );
  }

  const code = formatCode(invite.code);
  const text = getInviteText(code);
  return (
    <div className="space-y-3 rounded-2xl border border-rosewood-200 bg-rosewood-50/50 p-4 text-center">
      <p className="text-xs font-semibold text-warmgray-700">
        {isMe
          ? t("내 다른 기기에 넣을 초대 코드", "Invite code for my other device")
          : t(
              `${person.nickname}님의 휴대폰에 넣을 초대 코드`,
              `Invite code for ${person.nickname}'s phone`
            )}
      </p>
      <p
        data-testid="invite-code"
        className="select-all font-mono text-2xl font-bold tracking-widest text-rosewood-700"
      >
        {code}
      </p>
      <p className="text-xs leading-relaxed text-warmgray-600">
        {t(
          "24시간 안에 기기 한 대에서만 쓸 수 있어요. 이 코드를 아는 사람은 우리 기록을 볼 수 있으니 꼭 본인에게만 보내세요.",
          "It works on one device, within 24 hours. Anyone with this code can see your records, so send it only to the right person."
        )}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {"share" in navigator && (
          <button
            type="button"
            onClick={() => navigator.share({ text }).catch(() => {})}
            className="btn-primary text-xs"
          >
            <Share2 className="h-4 w-4" />
            {t("초대 보내기", "Send invite")}
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            navigator.clipboard.writeText(text).then(
              () => setCopied(true),
              () => {}
            )
          }
          className="btn-secondary text-xs"
        >
          <Copy className="h-4 w-4" />
          {copied ? t("복사했어요", "Copied") : t("초대 글 복사", "Copy invite")}
        </button>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => load(true)}
        className="text-xs text-warmgray-500 underline"
      >
        {t(
          "이 코드를 버리고 새로 만들기",
          "Discard this code and make a new one"
        )}
      </button>
      {problem && <Problem>{problem.describe()}</Problem>}
    </div>
  );
}

/** 서버에서 이 기기가 빠졌다. 기록은 그대로 두고 다시 이을 방법을 알려 준다. */
function Lost() {
  const { currentUser, forgetSpace } = useAppStore();
  const { busy, problem, run } = useServerAction();
  const me = currentUser.nickname;
  return (
    <>
      <div
        role="alert"
        className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-warmgray-800"
      >
        <p className="font-semibold">
          {t(
            "이 기기의 연결이 끊어졌어요.",
            "This device is no longer connected."
          )}
        </p>
        <p className="mt-1">
          {t(
            `기록은 이 기기에 그대로 있지만, 새로 쓰는 기록은 서로 오가지 않아요. 연결된 다른 휴대폰의 설정에서 ${me}님의 초대 코드를 받아 넣으면 이어서 쓸 수 있어요. 코드가 안 보이면 ${me} 옆의 '기기 추가'를 누르세요.`,
            `Your records are still here, but new ones aren't shared. To continue, get an invite code for ${me} from Settings on a phone that's still connected and enter it here. If no code is shown there, tap “Add device” next to ${me}.`
          )}
        </p>
      </div>
      <JoinForm />
      <button
        type="button"
        disabled={busy}
        onClick={() => run(forgetSpace)}
        className="text-xs text-warmgray-500 underline"
      >
        {t(
          "연결하지 않고 이 기기에서만 쓰기",
          "Stop sharing and use only this device"
        )}
      </button>
      {problem && <Problem>{problem.describe()}</Problem>}
    </>
  );
}

function LeaveButton() {
  const { state, leaveSpace, forgetSpace } = useAppStore();
  const { busy, problem, run } = useServerAction();
  const devices = Object.values(state.sync?.devices ?? {});
  const isLastDevice = devices.reduce((sum, n) => sum + n, 0) <= 1;

  const handleLeave = () =>
    run(async () => {
      const missing = (await getMissingPhotoKeys(state)).length;
      const question = [
        t("이 기기의 연결을 끊을까요?", "Disconnect this device?"),
        isLastDevice
          ? t(
              "기록은 이 기기에 남고, 서버에 있는 기록과 사진은 지워져요.",
              "Your records stay on this device. The copy on the server is deleted."
            )
          : t(
              "지금까지의 기록은 각 기기에 남고, 앞으로 쓰는 기록은 서로 보이지 않아요.",
              "Records so far stay on each device. New ones won't be shared."
            ),
        missing > 0 &&
          t(
            `아직 받지 못한 사진 ${missing}장은 이 기기에 남지 않아요.`,
            `${plural(missing, "photo")} not received yet won't be kept here.`
          ),
      ];
      if (window.confirm(question.filter(Boolean).join("\n"))) await leaveSpace();
    });

  return (
    <div className="space-y-2 border-t border-cream-200 pt-3">
      <button
        type="button"
        disabled={busy}
        onClick={handleLeave}
        className="text-xs text-warmgray-500 underline"
      >
        {t("이 기기의 연결 끊기", "Disconnect this device")}
      </button>
      {problem && (
        <>
          <Problem>{problem.describe()}</Problem>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(forgetSpace)}
            className="text-xs font-semibold text-rosewood-600 underline"
          >
            {t(
              "서버에 알리지 않고 이 기기에서만 끊기",
              "Disconnect here without telling the server"
            )}
          </button>
          <p className="text-xs leading-relaxed text-warmgray-500">
            {t(
              "이렇게 끊으면 서버의 기록은 지워지지 않고 남아요.",
              "The copy on the server will stay there."
            )}
          </p>
        </>
      )}
    </div>
  );
}
