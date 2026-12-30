import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { entregar } from '../../app/arquivos'
import { ErroBackup, gerarBackup, lerBackup, nomeDoArquivo, restaurar, resumir, temDados, type Backup as TipoBackup } from '../../backup/backup'
import { banco } from '../../banco/banco'
import { diaLocal } from '../../dominio/datas'
import { Confirmar } from '../../ui/Folha'
import { Voltar } from './Mais'

const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' })
const conta = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
const contagem = (r: ReturnType<typeof resumir>) =>
  `${conta(r.habitos, 'hábito', 'hábitos')}, ${conta(r.registros, 'registro', 'registros')}, ${conta(r.categorias, 'categoria', 'categorias')} e ${conta(r.metas, 'meta', 'metas')}`

export function Backup() {
  const campo = useRef<HTMLInputElement>(null)
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null)
  const [pendente, setPendente] = useState<{ backup: TipoBackup; atual: TipoBackup; origem: 'arquivo' | 'copiaInterna' } | null>(null)
  const info = useLiveQuery(async () => ({
    ultimo: ((await banco.ajustes.get('ultimoBackup'))?.valor as number | null | undefined) ?? null,
    copias: await banco.copiasSeguranca.orderBy('criadaEm').reverse().toArray(),
  }))

  async function exportar() {
    setMensagem(null)
    try {
      const backup = await gerarBackup(banco, __VERSAO__)
      const arquivo = new File([JSON.stringify(backup)], nomeDoArquivo(diaLocal()), { type: 'application/json' })
      if (!(await entregar(arquivo))) return
      await banco.ajustes.put({ chave: 'ultimoBackup', valor: Date.now() })
      setMensagem({ texto: 'Backup gerado. Confira se o arquivo ficou guardado onde você escolheu.', erro: false })
    } catch {
      setMensagem({ texto: 'Não foi possível gerar o backup. Tente de novo.', erro: true })
    }
  }

  async function preparar(conteudo: string, origem: 'arquivo' | 'copiaInterna') {
    setMensagem(null)
    try {
      setPendente({ backup: lerBackup(conteudo), atual: await gerarBackup(banco, __VERSAO__), origem })
    } catch (e) {
      setMensagem({ texto: e instanceof ErroBackup ? e.message : 'Não foi possível ler o arquivo. Nada foi alterado.', erro: true })
    }
  }

  async function confirmar() {
    const { backup, origem } = pendente!
    setPendente(null)
    try {
      await restaurar(banco, backup, __VERSAO__, origem)
      setMensagem({ texto: 'Tudo restaurado.', erro: false })
    } catch {
      setMensagem({ texto: 'A restauração falhou e nada foi alterado.', erro: true })
    }
  }

  return (
    <>
      <Voltar titulo="Backup" />
      {mensagem && (
        <p className={mensagem.erro ? 'aviso erro' : 'aviso'} role={mensagem.erro ? 'alert' : 'status'}>
          {mensagem.texto}
        </p>
      )}
      <section className="bloco">
        <h2 className="subtitulo">Exportar</h2>
        <p>Seus dados ficam só neste aparelho. Guarde uma cópia por semana em um lugar privado, como o app Arquivos.</p>
        <p className="suave">{info?.ultimo ? `Último backup: ${dataHora.format(info.ultimo)}` : 'Nenhum backup feito ainda.'}</p>
        <button type="button" className="botao" onClick={() => void exportar()}>
          Exportar backup
        </button>
        <p className="suave">O arquivo não tem senha. Quem abrir consegue ler tudo.</p>
      </section>
      <section className="bloco">
        <h2 className="subtitulo">Importar</h2>
        <p>Troca tudo o que está no app pelo conteúdo do arquivo. Você confere antes de confirmar.</p>
        <button type="button" className="botao claro" onClick={() => campo.current!.click()}>
          Escolher arquivo
        </button>
        <input
          ref={campo}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Arquivo de backup"
          onChange={(e) => {
            const arquivo = e.target.files?.[0]
            e.target.value = ''
            if (arquivo) void arquivo.text().then((t) => preparar(t, 'arquivo'))
          }}
        />
      </section>
      {!!info?.copias.length && (
        <section className="bloco">
          <h2 className="subtitulo">Cópias automáticas</h2>
          <p className="suave">Feitas antes de cada restauração. Ficam só neste aparelho e não substituem o backup.</p>
          <ul className="registros">
            {info.copias.map((c) => (
              <li key={c.id} className="registro registro-linha">
                <span className="registro-texto">{dataHora.format(c.criadaEm)}</span>
                <button type="button" className="botao claro pequeno" onClick={() => void preparar(c.conteudo, 'copiaInterna')}>
                  Voltar para esta
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {pendente && (
        <Confirmar
          titulo="Substituir seus dados?"
          texto={
            <>
              <p>
                <strong>Entra:</strong> {contagem(resumir(pendente.backup))}, de {dataHora.format(Date.parse(pendente.backup.exportadoEm))}.
              </p>
              <p>
                <strong>Sai:</strong> {contagem(resumir(pendente.atual))}.
              </p>
              {temDados(pendente.atual) && <p>Uma cópia do que sai fica guardada nesta tela.</p>}
            </>
          }
          confirmar="Substituir"
          perigo
          aoCancelar={() => setPendente(null)}
          aoConfirmar={() => void confirmar()}
        />
      )}
    </>
  )
}
