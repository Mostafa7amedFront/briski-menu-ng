const sql = "select json_agg(table_name order by table_name)::text as tables from information_schema.tables where table_schema='public';";
window.monaco.editor.getModels()[0].setValue(sql);
return 'set';