"""Plane stress, in SI. Integrate the stiffness of linear and bilinear
polynomials in global x/y using exact area moments about each cell centre."""
import os, math, functools
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['MKL_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
import numpy as np
@functools.lru_cache(None)
def solve_beam(i,nx,nu):
    E=200e9
    dx,dy,w=1/nx,.125,.05
    C=E/(1-nu**2)*np.array([[1,nu,0],[nu,1,0],[0,0,(1-nu)*.5]])
    m=6*(nx+1)
    K=np.zeros((m,m))
    P=np.zeros(m)
    P[-5::2]=[-25000,-50000,-25000]
    # Number nodes by columns. Use the inverse Vandermonde matrix for the shape functions.
    locations=np.array([[-dx/2,-dy/2],[dx/2,-dy/2],[dx/2,dy/2],[-dx/2,dy/2]])
    recovery=[]
    for corners in ([[0,1,2,3]] if i else [[0,1,2],[2,3,0]]):
        x,y=locations[corners].T
        V=np.column_stack((np.ones_like(x),x,y,x*y))[:,:len(x)]
        coeff=np.linalg.inv(V)
        def strain(u,v):
            M=np.zeros((3,2*len(x)))
            M[0,::2]=M[2,1::2]=u
            M[1,1::2]=M[2,::2]=v
            return M
        B=strain(coeff[1],coeff[2])
        K0=B.T@C@B
        if i:
            for du,dv,h in ((0,coeff[3],dx),(coeff[3],0,dy)):
                grad=strain(du,dv)
                K0+=grad.T@C@grad*h*h/12
        for j in range(nx):
            for k in range(2):
                nodes=3*j+k+np.array([0,3,4,1])[corners]
                idx=(2*nodes[:,None]+[0,1]).ravel()
                K[np.ix_(idx,idx)]+=K0*w*dx*dy/(1 if i else 2)
                recovery.append((idx,C@B))
    d=np.zeros_like(P)
    d[6:]=np.linalg.solve(K[6:,6:],P[6:])
    assert abs(np.sum((K@d-P)[1:6:2])-100000)<1e-4
    def vm(stress):
        a,b,t=stress
        return math.hypot(a-b,a,b,math.sqrt(6)*t)/math.sqrt(2)/1e6
    peak=max(vm(R@d[idx]) for idx,R in recovery)
    ref=100000/E*(4/(w*.25**3)+2.4*(1+nu)/(w*.25))
    return -d[-3],ref,peak
def check_beam(sample):
    d,ref,stress=solve_beam(*(sample[k] for k in ('i','nx','nu')))
    z=min(1,max(0,(sample['p']-.08)/.64))
    f=.2+.8*z*z*(3-2*z)
    for k,value,tol in [('P',100*f,.05001),('delta',d*f*1e3,.00501),('exact',ref*f*1e3,.00501),
                        ('ratio',100*d/ref,.05001),('vm',stress*f,.05001)]:
        assert abs(sample[k]-value)<tol,(k,value,sample)
    assert abs(sample['arrow'][1]-(.29+.81*f-.92*d/ref*f))<1e-6,sample
