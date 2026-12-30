
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "auditoria": {
                  Row: {
                    "antes": Json | null,"busca": string | null,"depois": Json | null,"empresa_id": string,"id": number,"operacao": string,"quando": string,"registro_id": string,"registro_rotulo": string,"tabela": string,"usuario_id": string | null,"usuario_nome": string
                  }
                  ComputedFields: never
                  Insert: {
                    "antes"?: Json | null,"busca"?: never,"depois"?: Json | null,"empresa_id": string,"id"?: never,"operacao": string,"quando"?: string,"registro_id": string,"registro_rotulo"?: string,"tabela": string,"usuario_id"?: string | null,"usuario_nome": string
                  }
                  Update: {
                    "antes"?: Json | null,"busca"?: never,"depois"?: Json | null,"empresa_id"?: string,"id"?: never,"operacao"?: string,"quando"?: string,"registro_id"?: string,"registro_rotulo"?: string,"tabela"?: string,"usuario_id"?: string | null,"usuario_nome"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "auditoria_empresa_id_fkey"
      columns: ["empresa_id"]
isOneToOne: false
      referencedRelation: "empresas"
      referencedColumns: ["id"]
    }
                  ]
                },"configuracoes": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"cep": string,"cidade": string,"cnpj": string,"email": string,"empresa_id": string,"endereco": string,"estado": string,"inscricao_estadual": string,"nome_fantasia": string,"ramo": string,"razao_social": string,"telefone": string,"versao": number,"whatsapp": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"cep"?: string,"cidade"?: string,"cnpj"?: string,"email"?: string,"empresa_id": string,"endereco"?: string,"estado"?: string,"inscricao_estadual"?: string,"nome_fantasia": string,"ramo"?: string,"razao_social"?: string,"telefone"?: string,"versao"?: number,"whatsapp"?: string
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"cep"?: string,"cidade"?: string,"cnpj"?: string,"email"?: string,"empresa_id"?: string,"endereco"?: string,"estado"?: string,"inscricao_estadual"?: string,"nome_fantasia"?: string,"ramo"?: string,"razao_social"?: string,"telefone"?: string,"versao"?: number,"whatsapp"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "configuracoes_empresa_id_fkey"
      columns: ["empresa_id"]
isOneToOne: true
      referencedRelation: "empresas"
      referencedColumns: ["id"]
    }
                  ]
                },"configuracoes_recibos": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"empresa_id": string,"impressao_automatica": boolean,"margem_mm": number,"mostrar_logo": boolean,"texto_rodape": string,"versao": number
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"empresa_id": string,"impressao_automatica"?: boolean,"margem_mm"?: number,"mostrar_logo"?: boolean,"texto_rodape"?: string,"versao"?: number
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"empresa_id"?: string,"impressao_automatica"?: boolean,"margem_mm"?: number,"mostrar_logo"?: boolean,"texto_rodape"?: string,"versao"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "configuracoes_recibos_empresa_id_fkey"
      columns: ["empresa_id"]
isOneToOne: true
      referencedRelation: "empresas"
      referencedColumns: ["id"]
    }
                  ]
                },"empresas": {
                  Row: {
                    "ativa": boolean,"criado_em": string,"id": string,"nome": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ativa"?: boolean,"criado_em"?: string,"id"?: string,"nome": string
                  }
                  Update: {
                    "ativa"?: boolean,"criado_em"?: string,"id"?: string,"nome"?: string
                  }
                  Relationships: [
                    
                  ]
                },"logos": {
                  Row: {
                    "criado_em": string,"criado_por": string | null,"dados": string,"empresa_id": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"criado_por"?: string | null,"dados": string,"empresa_id"?: string,"id"?: string
                  }
                  Update: {
                    "criado_em"?: string,"criado_por"?: string | null,"dados"?: string,"empresa_id"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "logos_empresa_id_fkey"
      columns: ["empresa_id"]
isOneToOne: false
      referencedRelation: "empresas"
      referencedColumns: ["id"]
    }
                  ]
                },"numeracoes": {
                  Row: {
                    "empresa_id": string,"proximo": number,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "empresa_id": string,"proximo"?: number,"tipo": string
                  }
                  Update: {
                    "empresa_id"?: string,"proximo"?: number,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "numeracoes_empresa_id_fkey"
      columns: ["empresa_id"]
isOneToOne: false
      referencedRelation: "empresas"
      referencedColumns: ["id"]
    }
                  ]
                },"permissoes": {
                  Row: {
                    "acao": string,"empresa_id": string,"modulo": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acao": string,"empresa_id": string,"modulo": string,"usuario_id": string
                  }
                  Update: {
                    "acao"?: string,"empresa_id"?: string,"modulo"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "permissoes_modulo_acao_fkey"
      columns: ["modulo","acao"]
isOneToOne: false
      referencedRelation: "permissoes_catalogo"
      referencedColumns: ["modulo","acao"]
    },{
      foreignKeyName: "permissoes_usuario_id_empresa_id_fkey"
      columns: ["usuario_id","empresa_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id","empresa_id"]
    }
                  ]
                },"permissoes_catalogo": {
                  Row: {
                    "acao": string,"funcionario_inicia": boolean,"funcionario_pode": boolean,"gerente_inicia": boolean,"modulo": string,"ordem": number,"rotulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acao": string,"funcionario_inicia"?: boolean,"funcionario_pode"?: boolean,"gerente_inicia"?: boolean,"modulo": string,"ordem": number,"rotulo": string
                  }
                  Update: {
                    "acao"?: string,"funcionario_inicia"?: boolean,"funcionario_pode"?: boolean,"gerente_inicia"?: boolean,"modulo"?: string,"ordem"?: number,"rotulo"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recibos": {
                  Row: {
                    "busca": string | null,"cancelado_em": string | null,"cancelado_por": string | null,"cancelado_por_nome": string | null,"chave": string,"data_recebimento": string,"descricao": string,"documento": string,"emitido_em": string,"emitido_por": string | null,"emitido_por_nome": string,"empresa": NonNullable<Json>,"empresa_id": string,"id": string,"impressoes": number,"justificativa": string | null,"logo_id": string | null,"nome": string,"numero": number,"observacoes": string,"os": string,"pdfs": number,"situacao": string,"substitui": number | null,"substituido_por": number | null,"tipo_pagamento": Database["public"]['Enums']["tipo_pagamento"],"valor_centavos": number
                  }
                  ComputedFields: never
                  Insert: {
                    "busca"?: never,"cancelado_em"?: string | null,"cancelado_por"?: string | null,"cancelado_por_nome"?: string | null,"chave": string,"data_recebimento": string,"descricao"?: string,"documento"?: string,"emitido_em"?: string,"emitido_por"?: string | null,"emitido_por_nome": string,"empresa": NonNullable<Json>,"empresa_id": string,"id"?: string,"impressoes"?: number,"justificativa"?: string | null,"logo_id"?: string | null,"nome": string,"numero": number,"observacoes"?: string,"os"?: string,"pdfs"?: number,"situacao"?: string,"substitui"?: number | null,"substituido_por"?: number | null,"tipo_pagamento": Database["public"]['Enums']["tipo_pagamento"],"valor_centavos": number
                  }
                  Update: {
                    "busca"?: never,"cancelado_em"?: string | null,"cancelado_por"?: string | null,"cancelado_por_nome"?: string | null,"chave"?: string,"data_recebimento"?: string,"descricao"?: string,"documento"?: string,"emitido_em"?: string,"emitido_por"?: string | null,"emitido_por_nome"?: string,"empresa"?: NonNullable<Json>,"empresa_id"?: string,"id"?: string,"impressoes"?: number,"justificativa"?: string | null,"logo_id"?: string | null,"nome"?: string,"numero"?: number,"observacoes"?: string,"os"?: string,"pdfs"?: number,"situacao"?: string,"substitui"?: number | null,"substituido_por"?: number | null,"tipo_pagamento"?: Database["public"]['Enums']["tipo_pagamento"],"valor_centavos"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "recibos_empresa_id_fkey"
      columns: ["empresa_id"]
isOneToOne: false
      referencedRelation: "empresas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recibos_empresa_id_substitui_fkey"
      columns: ["empresa_id","substitui"]
isOneToOne: false
      referencedRelation: "recibos"
      referencedColumns: ["empresa_id","numero"]
    },{
      foreignKeyName: "recibos_empresa_id_substituido_por_fkey"
      columns: ["empresa_id","substituido_por"]
isOneToOne: false
      referencedRelation: "recibos"
      referencedColumns: ["empresa_id","numero"]
    },{
      foreignKeyName: "recibos_logo_id_empresa_id_fkey"
      columns: ["logo_id","empresa_id"]
isOneToOne: false
      referencedRelation: "logos"
      referencedColumns: ["id","empresa_id"]
    }
                  ]
                },"recibos_modelos": {
                  Row: {
                    "ativo": boolean,"atualizado_em": string,"atualizado_por": string | null,"criado_em": string,"criado_por": string | null,"descricao": string,"empresa_id": string,"id": string,"nome": string,"observacoes": string,"tipo_pagamento": Database["public"]['Enums']["tipo_pagamento"] | null,"versao": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string,"empresa_id"?: string,"id"?: string,"nome": string,"observacoes"?: string,"tipo_pagamento"?: Database["public"]['Enums']["tipo_pagamento"] | null,"versao"?: number
                  }
                  Update: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string,"empresa_id"?: string,"id"?: string,"nome"?: string,"observacoes"?: string,"tipo_pagamento"?: Database["public"]['Enums']["tipo_pagamento"] | null,"versao"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "recibos_modelos_empresa_id_fkey"
      columns: ["empresa_id"]
isOneToOne: false
      referencedRelation: "empresas"
      referencedColumns: ["id"]
    }
                  ]
                },"usuarios": {
                  Row: {
                    "ativo": boolean,"atualizado_em": string,"atualizado_por": string | null,"busca": string | null,"criado_em": string,"criado_por": string | null,"email": string,"empresa_id": string,"id": string,"nome": string,"papel": Database["public"]['Enums']["papel_usuario"],"trocar_senha": boolean,"versao": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"email": string,"empresa_id": string,"id": string,"nome": string,"papel"?: Database["public"]['Enums']["papel_usuario"],"trocar_senha"?: boolean,"versao"?: number
                  }
                  Update: {
                    "ativo"?: boolean,"atualizado_em"?: string,"atualizado_por"?: string | null,"busca"?: never,"criado_em"?: string,"criado_por"?: string | null,"email"?: string,"empresa_id"?: string,"id"?: string,"nome"?: string,"papel"?: Database["public"]['Enums']["papel_usuario"],"trocar_senha"?: boolean,"versao"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "usuarios_empresa_id_fkey"
      columns: ["empresa_id"]
isOneToOne: false
      referencedRelation: "empresas"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "atualizar_usuario":
{ Args: { "p_id": string,"p_nome": string,"p_papel": Database["public"]['Enums']["papel_usuario"],"p_permissoes": (string)[],"p_versao": number }; Returns: undefined
                           },
"avancar_numeracao_dos_recibos":
{ Args: { "p_proximo": number }; Returns: undefined
                           },
"cancelar_recibo":
{ Args: { "p_justificativa": string,"p_numero": number }; Returns: undefined
                           },
"confirmar_troca_de_senha":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"criar_usuario":
{ Args: { "p_id": string,"p_nome": string,"p_papel": Database["public"]['Enums']["papel_usuario"],"p_permissoes": (string)[] }; Returns: undefined
                           },
"emitir_recibo":
{ Args: { "p_chave": string,"p_confirmar"?: boolean,"p_corrigir"?: number,"p_dados": Json,"p_justificativa"?: string }; Returns: number
                           },
"importar_recibos":
{ Args: { "p_empresa": string,"p_proximo": number,"p_recibos": Json }; Returns: number
                           },
"proximo_recibo":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"registrar_saida_do_recibo":
{ Args: { "p_numero": number,"p_pdf": boolean }; Returns: undefined
                           },
"resumo_dos_recibos":
{ Args: Record<PropertyKey, never>; Returns: {
              "cancelados": number,"cancelados_no_mes": number,"no_mes": number,"recebido_no_mes": number,"total": number,"ultimo": number
            }[]
                           }
          }
          Enums: {
            "papel_usuario": "administrador"|"gerente"|"funcionario","tipo_pagamento": "dinheiro"|"pix"|"cartao_debito"|"cartao_credito"|"transferencia"|"cheque"|"outros"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "papel_usuario": ["administrador", "gerente", "funcionario"],"tipo_pagamento": ["dinheiro", "pix", "cartao_debito", "cartao_credito", "transferencia", "cheque", "outros"]
          }
        }
} as const
