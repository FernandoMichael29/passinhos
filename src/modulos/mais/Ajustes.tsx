import { useEffect, useState } from 'react'
import { procurarVersao } from '../../app/atualizacao'
import { instalado, useDados } from '../../app/ganchos'
import { apagarTudo } from '../../backup/backup'
import { excluirCategoria, trocarOrdem } from '../../banco/acoes'
import { banco } from '../../banco/banco'
import type { Categoria } from '../../dominio/tipos'
import { Confirmar } from '../../ui/Folha'
import { Icone } from '../../ui/Icone'
import { Voltar } from './Mais'

export function Ajustes() {
  const dados = useDados()
  const [protegido, setProtegido] = useState<boolean | null>(null)
  const [excluir, setExcluir] = useState<Categoria | null>(null)
  const [apagar, setApagar] = useState(false)
  const [palavra, setPalavra] = useState('')
  const [versao, setVersao] = useState('')

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setProtegido)
  }, [])

  if (!dados) return null
  const ativos = dados.habitos.filter((h) => h.arquivadoEm === null)
  const arquivados = dados.habitos.filter((h) => h.arquivadoEm !== null)

  return (
    <>
      <Voltar titulo="Ajustes" />
      {ativos.length > 1 && (
        <section className="bloco">
          <h2 className="subtitulo">Ordem dos hábitos</h2>
          <ul className="registros">
            {ativos.map((h, i) => (
              <li key={h.id} className="registro registro-linha">
                <span className="registro-texto">
                  {h.emoji} {h.nome}
                </span>
                <button type="button" className="redondo" aria-label={`Subir ${h.nome}`} disabled={i === 0} onClick={() => void trocarOrdem(banco, h, ativos[i - 1]!)}>
                  <Icone nome="subir" />
                </button>
                <button
                  type="button"
                  className="redondo"
                  aria-label={`Descer ${h.nome}`}
                  disabled={i === ativos.length - 1}
                  onClick={() => void trocarOrdem(banco, h, ativos[i + 1]!)}
                >
                  <Icone nome="descer" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {dados.categorias.length > 0 && (
        <section className="bloco">
          <h2 className="subtitulo">Categorias</h2>
          <ul className="registros">
            {dados.categorias.map((c) => (
              <li key={c.id} className="registro registro-linha">
                <input
                  className="registro-texto"
                  aria-label={`Nome da categoria ${c.nome}`}
                  defaultValue={c.nome}
                  maxLength={40}
                  onBlur={(e) => {
                    const nome = e.target.value.trim()
                    if (nome) void banco.categorias.update(c.id, { nome })
                    else e.target.value = c.nome
                  }}
                />
                <button type="button" className="redondo" aria-label={`Excluir categoria ${c.nome}`} onClick={() => setExcluir(c)}>
                  <Icone nome="lixeira" tamanho={20} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {arquivados.length > 0 && (
        <section className="bloco">
          <h2 className="subtitulo">Hábitos arquivados</h2>
          <ul className="registros">
            {arquivados.map((h) => (
              <li key={h.id} className="registro registro-linha">
                <span className="registro-texto">
                  {h.emoji} {h.nome}
                </span>
                <button type="button" className="botao claro pequeno" onClick={() => void banco.habitos.update(h.id, { arquivadoEm: null })}>
                  Trazer de volta
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="bloco">
        <h2 className="subtitulo">Sobre</h2>
        <dl className="dados">
          <dt>Versão</dt>
          <dd>{__VERSAO__}</dd>
          <dt>Aberto pela Tela de Início</dt>
          <dd>{instalado() ? 'Sim' : 'Não'}</dd>
          <dt>Armazenamento protegido</dt>
          <dd>{protegido === null ? 'Não informado' : protegido ? 'Sim' : 'Ainda não'}</dd>
        </dl>
        <button
          type="button"
          className="botao claro"
          onClick={() => {
            setVersao('Procurando…')
            void procurarVersao().then((r) =>
              setVersao(
                {
                  nova: 'Há uma versão nova. Toque em Atualizar no aviso que aparece embaixo.',
                  atual: 'Você já está na versão mais recente.',
                  erro: 'Não foi possível procurar agora. Confira a internet e tente de novo.',
                }[r],
              ),
            )
          }}
        >
          Procurar atualização
        </button>
        {versao && <p role="status">{versao}</p>}
      </section>
      <section className="bloco">
        <h2 className="subtitulo">Apagar tudo</h2>
        <p>Remove hábitos, registros, metas e cópias deste aparelho. Exporte um backup antes.</p>
        <button type="button" className="botao claro perigo-texto" onClick={() => setApagar(true)}>
          Apagar tudo
        </button>
      </section>

      {excluir && (
        <Confirmar
          titulo="Excluir categoria?"
          texto={<p>Os hábitos de “{excluir.nome}” continuam existindo, sem categoria.</p>}
          confirmar="Excluir"
          perigo
          aoCancelar={() => setExcluir(null)}
          aoConfirmar={() => {
            void excluirCategoria(banco, excluir.id)
            setExcluir(null)
          }}
        />
      )}
      {apagar && (
        <Confirmar
          titulo="Apagar todos os dados?"
          texto={
            <>
              <p>Não dá para desfazer. Para confirmar, escreva APAGAR.</p>
              <label className="campo">
                <span>Confirmação</span>
                <input value={palavra} autoComplete="off" autoCapitalize="characters" onChange={(e) => setPalavra(e.target.value)} />
              </label>
            </>
          }
          confirmar="Apagar tudo"
          perigo
          aoCancelar={() => {
            setApagar(false)
            setPalavra('')
          }}
          aoConfirmar={() => {
            if (palavra.trim().toUpperCase() !== 'APAGAR') return
            void apagarTudo(banco)
            setApagar(false)
            setPalavra('')
          }}
        />
      )}
    </>
  )
}
