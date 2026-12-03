-- Tabelas da própria plataforma (não vêm do Salesforce nem do TOTVS)
IF SCHEMA_ID('plataforma') IS NULL EXEC('CREATE SCHEMA plataforma');
GO
IF OBJECT_ID('plataforma.eventos') IS NULL
CREATE TABLE plataforma.eventos (
  id bigint IDENTITY(1,1) PRIMARY KEY,
  sala nvarchar(30) NOT NULL DEFAULT 'producao',
  uid nvarchar(60) NOT NULL UNIQUE,
  tipo nvarchar(40) NOT NULL,
  dados nvarchar(max) NOT NULL DEFAULT '{}',
  autor nvarchar(20) NULL,
  criado_em datetime2 NOT NULL DEFAULT sysdatetime()
);
GO
IF OBJECT_ID('plataforma.cargas') IS NULL
CREATE TABLE plataforma.cargas (
  id bigint IDENTITY(1,1) PRIMARY KEY,
  hash nvarchar(64) NOT NULL,
  linhas int NOT NULL,
  dados nvarchar(max) NOT NULL,
  lida_em datetime2 NOT NULL DEFAULT sysdatetime()
);
GO
IF OBJECT_ID('plataforma.usuarios') IS NULL
CREATE TABLE plataforma.usuarios (
  matricula nvarchar(20) PRIMARY KEY,
  login nvarchar(120) NOT NULL UNIQUE,
  senha_hash nvarchar(200) NOT NULL,
  atualizado_em datetime2 NOT NULL DEFAULT sysdatetime()
);
GO
