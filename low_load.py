"""Apply a temporary Windows job to this worker and its children only. Fail closed."""
import ctypes as c
from ctypes import wintypes as w
import os,sys,runpy
from pathlib import Path
if __name__=='__main__':
    assert os.name=='nt' and c.sizeof(c.c_void_p)==8
    assert len(sys.argv)>=2 and sys.argv[1] in ('pack.py','info','integrate.py','sync_hashes.py','build_evidence_ledger.py','verify_spatial3d.py','capture_full3d.py','capture_review_proof.py','audit_dynamic_ui.py','goal_gate.py','export_dc_gifs_v2.py','probe.py','sliders.py','verify_p0.py','verify_forming.py','verify_lab.py','verify_radiation.py','verify_film.py','verify_path.py','check_atlas.py','evidence_queue.py','verify_controls.py','verify_material.py','verify_layout.py','review_images.py','verify_kinematics.py','verify_cutting.py','shot_targets.py','verify_camera.py','verify_lessons.py','verify_sources.py','release_table.py','silent_review.py')
    class Basic(c.Structure):
        _fields_=[('pt',c.c_int64),('jt',c.c_int64),('flags',w.DWORD),
                  ('minimum',c.c_size_t),('maximum',c.c_size_t),('processes',w.DWORD),
                  ('affinity',c.c_size_t),('priority',w.DWORD),('schedule',w.DWORD)]
    class Limits(c.Structure):
        _fields_=[('basic',Basic),('io',c.c_uint64*6),('proc',c.c_size_t),
                  ('memory',c.c_size_t),('peakprocess',c.c_size_t),('peakjob',c.c_size_t)]
    class CPU(c.Structure):
        _fields_=[('flags',w.DWORD),('rate',w.DWORD)]
    kernel=c.WinDLL('kernel32',use_last_error=True)
    def call(name,result,*types):
        f=getattr(kernel,name)
        f.argtypes=types
        f.restype=result
        def checked(*args):
            ret=f(*args)
            if not ret:raise c.WinError(c.get_last_error())
            return ret
        return checked
    job=call('CreateJobObjectW',w.HANDLE,w.LPVOID,w.LPCWSTR)(None,None)
    set_job=call('SetInformationJobObject',w.BOOL,w.HANDLE,c.c_int,w.LPVOID,w.DWORD)
    get_job=call('QueryInformationJobObject',w.BOOL,w.HANDLE,c.c_int,w.LPVOID,w.DWORD,w.LPVOID)
    p=call('GetCurrentProcess',w.HANDLE)()
    limit=Limits()
    limit.basic.flags=0x200
    budget=896 if sys.argv[1] in ('review_images.py','check_atlas.py','verify_layout.py','verify_path.py','silent_review.py','capture_full3d.py','capture_review_proof.py','audit_dynamic_ui.py','export_dc_gifs_v2.py') else 512
    limit.memory=budget*1024**2
    cpu=CPU(5,500)
    set_job(job,9,c.byref(limit),c.sizeof(limit))
    set_job(job,15,c.byref(cpu),c.sizeof(cpu))
    call('AssignProcessToJobObject',w.BOOL,w.HANDLE,w.HANDLE)(job,p)
    call('SetPriorityClass',w.BOOL,w.HANDLE,w.DWORD)(p,0x40)
    # Confine browser workers to two logical processors. Keep the aggregate 5 percent job cap.
    if budget>512:
        m=c.c_size_t();hardware=c.c_size_t()
        call('GetProcessAffinityMask',w.BOOL,w.HANDLE,w.LPVOID,w.LPVOID)(p,c.byref(m),c.byref(hardware))
        cores=[1<<i for i in range(64) if m.value&(1<<i)]
        call('SetProcessAffinityMask',w.BOOL,w.HANDLE,c.c_size_t)(p,sum(cores[-2:]))
    def check_limits():
        mem=Limits()
        ctl=CPU()
        get_job(job,9,c.byref(mem),c.sizeof(mem),None)
        get_job(job,15,c.byref(ctl),c.sizeof(ctl),None)
        if (ctl.flags,ctl.rate,mem.basic.flags&512,mem.memory)!=(5,500,512,limit.memory):
            raise RuntimeError('resource limits not applied')
        print('job CPU',ctl.rate/100,'%, job commit limit',mem.memory//2**20,'MiB, peak',round(mem.peakjob/2**20,1),'MiB',flush=True)
    check_limits()
    if sys.argv[1]!='info':
        sys.argv=sys.argv[1:]
        runpy.run_path(str(Path(__file__).with_name(sys.argv[0])),run_name='__main__')
        check_limits()
