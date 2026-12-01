'use client';

import type { Address, AddressInput } from '@mvp/shared';
import { type FormEvent, useState } from 'react';
import { api } from '../../lib/api';
import regions from '../../lib/regions.json';
import { isZip, phoneError } from '../../lib/validate';
import { Field } from '../field';

// Add or change a saved Address: the same fields as checkout's Alamat step, plus the recipient's phone.
export function AddressForm({ address, onSaved, onCancel }: { address: Address | null; onSaved: (saved: Address) => void; onCancel: () => void }) {
  const [form, setForm] = useState({
    recipientName: address?.recipientName ?? '',
    phone: address?.phone ?? '',
    line1: address?.line1 ?? '',
    region: address?.region ?? '',
    city: address?.city ?? '',
    district: address?.district ?? '',
    postalCode: address?.postalCode ?? '',
    note: address?.note ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const set = (field: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '' }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = {
      recipientName: form.recipientName.trim() ? '' : 'Isi nama penerima.',
      phone: phoneError(form.phone),
      line1: form.line1.trim().length >= 10 ? '' : 'Tulis alamat lengkap: jalan, nomor, RT/RW.',
      region: form.region ? '' : 'Pilih provinsi.',
      city: form.city ? '' : 'Pilih kota.',
      district: form.district.trim() ? '' : 'Isi kecamatan.',
      postalCode: isZip(form.postalCode) ? '' : 'Kode pos harus 5 angka.',
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    setPending(true);
    const body: AddressInput = { ...form, recipientName: form.recipientName.trim(), line1: form.line1.trim(), district: form.district.trim(), postalCode: form.postalCode.trim(), note: form.note.trim() };
    const r = address ? await api<Address>(`/addresses/${address.id}`, 'PATCH', body) : await api<Address>('/addresses', 'POST', body);
    if (r.data) return onSaved(r.data);
    setFailed(r.error.message ?? 'Alamat belum bisa disimpan. Coba lagi.');
    setPending(false);
  };

  return (
    <form className="addr" noValidate onSubmit={submit} style={{ gap: 'var(--space-md)' }}>
      <Field label="Nama penerima" id="a-name" autoComplete="name" value={form.recipientName} error={errors.recipientName} onChange={(e) => set('recipientName', e.target.value)} />
      <Field label="Nomor HP" id="a-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0812 3456 7890" value={form.phone} error={errors.phone} onChange={(e) => set('phone', e.target.value)} />
      <Field
        label="Alamat lengkap"
        id="a-line"
        error={errors.line1}
        control={(p) => <textarea {...p} autoComplete="street-address" placeholder="Jl. Kemang Raya No. 10, RT 02/RW 03" value={form.line1} onChange={(e) => set('line1', e.target.value)} />}
      />
      <Field
        label="Provinsi"
        id="a-prov"
        error={errors.region}
        control={(p) => (
          <select
            {...p}
            value={form.region}
            onChange={(e) => {
              set('region', e.target.value);
              set('city', '');
            }}
          >
            <option value="">Pilih provinsi</option>
            {Object.keys(regions).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        )}
      />
      <Field
        label="Kota / kabupaten"
        id="a-city"
        error={errors.city}
        control={(p) => (
          <select {...p} value={form.city} disabled={!form.region} onChange={(e) => set('city', e.target.value)}>
            <option value="">Pilih kota</option>
            {(regions[form.region as keyof typeof regions] ?? []).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        )}
      />
      <Field label="Kecamatan" id="a-dist" value={form.district} error={errors.district} onChange={(e) => set('district', e.target.value)} />
      <Field label="Kode pos" id="a-zip" inputMode="numeric" maxLength={5} placeholder="12730" value={form.postalCode} error={errors.postalCode} onChange={(e) => set('postalCode', e.target.value)} />
      <Field
        label={
          <>
            Catatan untuk kurir <span className="opt-label">(opsional)</span>
          </>
        }
        id="a-note"
        value={form.note}
        onChange={(e) => set('note', e.target.value)}
      />
      {failed && (
        <p className="alert error" role="alert">
          <i className="ti ti-alert-circle" aria-hidden="true" />
          {failed}
        </p>
      )}
      <div style={{ display: 'flex', gap: 'var(--space-md)', alignItems: 'center' }}>
        <button className="btn btn-primary" type="submit" disabled={pending}>
          Simpan
        </button>
        <button className="btn btn-text" type="button" style={{ textDecoration: 'underline' }} onClick={onCancel}>
          Batal
        </button>
      </div>
    </form>
  );
}
