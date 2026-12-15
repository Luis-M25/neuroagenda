'use client';

import { useState } from 'react';
import { Lock, FileText, Loader2 } from 'lucide-react';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';

interface CertificadoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerar: (password: string, observaciones?: string) => Promise<void>;
}

export function CertificadoModal({ isOpen, onClose, onGenerar }: CertificadoModalProps) {
  const [password, setPassword] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!password) {
      setError('La contraseña es requerida');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onGenerar(password, observaciones.trim() || undefined);
      setPassword('');
      setObservaciones('');
      onClose();
    } catch (e: any) {
      setError(e.message || 'Error al generar certificado');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="hce-modal hce-textos-compactos">
      <div className="hce-dialogo hce-dialogo-cuerpo" role="dialog" aria-label="Certificado de asistencia">
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-success-100 rounded-full flex items-center justify-center mx-auto mb-3">
            <FileText className="w-6 h-6 text-success-600" />
          </div>
          <h2 className="text-lg font-bold text-neutral-900">Certificado de asistencia</h2>
          <p className="text-sm text-neutral-500 mt-1">
            Genere un certificado médico que justifique la asistencia del paciente a esta consulta.
          </p>
        </div>

        <div className="space-y-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Contraseña</label>
            <TextoInput
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              placeholder="Ingrese su contraseña"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">
              Observaciones (opcional)
            </label>
            <TextoArea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              rows={3}
              maxLength={500}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
              placeholder="Ej.: Se indica reposo durante 3 días"
            />
          </div>

          {error && <p className="text-xs text-danger-600">{error}</p>}

          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={submitting}
              className="flex-1 px-4 py-2 border rounded-lg text-sm text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting || !password}
              className="flex-1 px-4 py-2 bg-success-600 text-white rounded-lg text-sm hover:bg-success-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
              {submitting ? 'Generando...' : 'Generar Certificado'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
