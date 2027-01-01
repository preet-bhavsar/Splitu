import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, Share2, ShieldAlert } from 'lucide-react';
import { Avatar, Button, Field, Input, Modal, MoneyText } from '@/components/ui';
import { buildUpiUri, generateUpiRef, isValidUpiId } from '@/core/upi/upi';
import { paiseToPlainDecimal, formatINR } from '@/core/money';
import { useAppStore } from '@/store/useAppStore';

export function UpiModal({
  open,
  onClose,
  groupId,
  fromUserId,
  toUserId,
  toUserName,
  toUserColor,
  defaultVpa = '',
  amountMinor,
  note = 'Splitu Settlement',
}: {
  open: boolean;
  onClose: () => void;
  groupId: string;
  fromUserId: string;
  toUserId: string;
  toUserName: string;
  toUserColor?: string;
  defaultVpa?: string;
  amountMinor: number;
  note?: string;
}) {
  const recordSettlement = useAppStore((s) => s.recordSettlement);
  const pushToast = useAppStore((s) => s.pushToast);

  const [vpa, setVpa] = useState(defaultVpa);
  const [utr, setUtr] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [upiRef] = useState(() => generateUpiRef('SPL'));

  const valid = isValidUpiId(vpa);
  const upiUri = useMemo(() => {
    if (!valid || amountMinor <= 0) return null;
    try {
      return buildUpiUri({ vpa, payeeName: toUserName, amountMinor, note, transactionRef: upiRef });
    } catch {
      return null;
    }
  }, [valid, vpa, toUserName, amountMinor, note, upiRef]);

  const copyText = async (value: string, key: string, label: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    pushToast(`${label} copied`);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleShare = async () => {
    if (!upiUri) return;
    const text = `Payment request via Splitu\nPay ${toUserName}: ${formatINR(amountMinor)}\nUPI ID: ${vpa}\nLink: ${upiUri}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Splitu UPI Payment Request', text });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await copyText(text, 'share', 'Payment request');
  };

  const handleManualConfirm = () => {
    recordSettlement({
      groupId,
      fromUserId,
      toUserId,
      amountMinor,
      method: 'upi',
      upiRefTr: upiRef,
      upiUtr: utr.trim() || undefined,
      note,
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Pay via UPI" maxWidth="max-w-md">
      <div className="space-y-4">
        <div className="flex flex-col items-center rounded-2xl border border-slate-100 bg-slate-50 p-5 text-center">
          <Avatar name={toUserName} color={toUserColor} size="md" />
          <p className="mt-2 text-sm font-bold text-slate-900">{toUserName}</p>
          <MoneyText paise={amountMinor} className="mt-1 text-2xl font-extrabold text-slate-900" />
          {upiUri ? (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <QRCodeSVG value={upiUri} size={156} />
            </div>
          ) : (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <ShieldAlert size={15} className="shrink-0" />
              Enter a valid UPI ID below to generate QR & payment link.
            </div>
          )}
        </div>

        <Field
          label="Recipient UPI ID"
          error={vpa && !valid ? 'Enter a valid UPI ID (e.g. name@okicici)' : undefined}
        >
          <Input
            value={vpa}
            onChange={(e) => setVpa(e.target.value)}
            placeholder="name@okicici"
            error={Boolean(vpa && !valid)}
          />
        </Field>

        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!valid}
            onClick={() => void copyText(vpa, 'vpa', 'UPI ID')}
          >
            {copiedKey === 'vpa' ? <Check size={14} /> : <Copy size={14} />}
            UPI ID
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void copyText(paiseToPlainDecimal(amountMinor), 'amt', 'Amount')}
          >
            {copiedKey === 'amt' ? <Check size={14} /> : <Copy size={14} />}
            Amount
          </Button>
          <Button variant="outline" size="sm" disabled={!upiUri} onClick={() => void handleShare()}>
            <Share2 size={14} />
            Share
          </Button>
        </div>

        {upiUri ? (
          <a
            href={upiUri}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            <ExternalLink size={16} />
            Open UPI App
          </a>
        ) : null}

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
          <p className="text-xs font-medium text-slate-600 leading-relaxed">
            <strong>Manual confirmation:</strong> Opening a UPI app does not verify payment automatically. Only click below after completing the transfer so {toUserName} can confirm receipt.
          </p>
          <Input
            value={utr}
            onChange={(e) => setUtr(e.target.value)}
            placeholder="Optional 12-digit UTR / Ref No."
          />
          <Button variant="secondary" className="w-full" onClick={handleManualConfirm}>
            I Have Paid — Record as Pending
          </Button>
        </div>
      </div>
    </Modal>
  );
}
