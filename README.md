# Passinhos

App pessoal de hábitos e organização para iPhone, em português. Funciona offline e guarda os dados só no aparelho: sem login, servidor ou rastreamento.

**Nenhum dado pessoal entra neste repositório.** Os dados de uso entram e saem do app por arquivo JSON, na tela Backup.

```
npm install
npm run dev      # desenvolvimento
npm test         # regras de cálculo, banco e backup
npm run build    # gera dist/
npm run e2e      # testes pela tela (usa o Edge instalado)
```

Regras para não perder dados em atualizações: [src/banco/banco.ts](src/banco/banco.ts).