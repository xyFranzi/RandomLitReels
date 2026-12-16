import {afterEach,expect,it,vi} from 'vitest';
import {db,restore} from './db';

afterEach(()=>vi.restoreAllMocks());

it.each(['LitReels','RandomLitReels','RandomLitFeed'])('accepts %s backups before starting the write transaction',async app=>{
 const write=vi.spyOn(db,'transaction').mockResolvedValue(undefined);
 const tables=Object.fromEntries(db.tables.map(table=>[table.name,[]]));
 for(const version of [1,2])await restore({app,version,...tables});
 expect(write).toHaveBeenCalledTimes(2);
 await expect(restore({app:'Other',version:2,...tables})).rejects.toThrow();
 expect(write).toHaveBeenCalledTimes(2);
});
