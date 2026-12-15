'use client';
// A plataforma roda no navegador (dados por sessão, cálculo em TypeScript): sem renderização no servidor.
import dynamic from 'next/dynamic';
const Inicio = dynamic(() => import('../src/Inicio'), { ssr: false, loading: () => null });
export default function Pagina() { return <Inicio />; }
