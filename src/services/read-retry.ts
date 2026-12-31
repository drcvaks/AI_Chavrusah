// A transport retry never retries permission errors or source publication.
export function retryableRead(action:unknown,error:unknown){return ['open','history','catalog','contents','navigation','links','versions'].includes(String(action))&&!!error&&typeof error==='object'&&'name' in error&&['FunctionsFetchError','FunctionsRelayError'].includes(String(error.name));}
