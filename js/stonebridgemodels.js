// Which model stands where in Stonebridge's Great Square district (within 52 of the middle),
// made by scripts/stonebridgedata.mjs from the grey box: do not edit by hand, run that again.
// Read it through PLACES (js/stonebridgeplaces.js), which says what each part is; how `stands` is
// written: scripts/packplaces.js.
/** @type {{ models: Record<string, { box: number[], tint: number }>, letters: string, stands: Record<string, string>, lots: number[][] }} */
export const TOWN_MODELS = {
  models: {
    apothecary: { box: [-0.484, -0.9552, -0.655, 0.5014, 0.9525, 0.6392], tint: 1 },
    bank: { box: [-0.9512, -0.911, -0.779, 0.9511, 0.9077, 0.774], tint: 1 },
    barrel: { box: [-0.3786, 0, -0.3958, 0.3786, 1.0021, 0.3958], tint: 1 },
    baskets: { box: [-0.4895, 0, -0.5013, 0.4895, 0.6029, 0.5013], tint: 1 },
    bench: { box: [-0.5004, 0.0006, -0.1916, 0.4998, 0.5263, 0.1859], tint: 1 },
    blacksmith: { box: [-0.9032, -0.7454, -0.9556, 0.9043, 0.7418, 0.9427], tint: 1 },
    'broken-fence': { box: [-0.4768, -0.1595, -0.0593, 0.4749, 0.1575, 0.051], tint: 1 },
    'budget-inn': { box: [-0.9436, -0.8721, -0.7339, 0.9491, 0.8748, 0.7373], tint: 1 },
    'cat-bench': { box: [-0.499, 0, -0.2837, 0.499, 0.7276, 0.2837], tint: 1 },
    'crystal-lamp': { box: [-0.3254, 0, -0.1608, 0.3254, 1.0017, 0.1608], tint: 1 },
    enchanter: { box: [-0.3745, -0.972, -0.5033, 0.3697, 0.9542, 0.51], tint: 1 },
    'explorers-guild': { box: [-0.9477, -0.9564, -0.7913, 0.9395, 0.9514, 0.8203], tint: 1 },
    'flat-rock': { box: [-0.4991, 0, -0.3796, 0.4991, 0.3501, 0.3796], tint: 1 },
    'flower-box': { box: [-0.5005, 0, -0.2622, 0.5005, 0.5032, 0.2622], tint: 1 },
    'flower-bush': { box: [-0.4987, 0, -0.4992, 0.4987, 0.5649, 0.4992], tint: 1 },
    fountain: { box: [-0.8103, -0.9519, -0.8174, 0.8138, 0.9491, 0.8174], tint: 1 },
    'goods-cart': { box: [-0.3426, 0, -0.5002, 0.3426, 0.7076, 0.5002], tint: 1 },
    'house-a': { box: [-0.3206, -0.9519, -0.401, 0.3204, 0.9504, 0.3907], tint: 1 },
    'house-a-far': { box: [-0.3174, -0.9516, -0.3971, 0.3173, 0.9504, 0.3901], tint: 1 },
    'house-b': { box: [-0.9497, -0.7391, -0.5736, 0.948, 0.7262, 0.5709], tint: 1 },
    'house-b-far': { box: [-0.9497, -0.7377, -0.5718, 0.948, 0.7257, 0.5709], tint: 1 },
    'house-c': { box: [-0.7324, -0.9545, -0.5393, 0.7474, 0.9489, 0.5431], tint: 1 },
    'house-e': { box: [-0.6117, -0.9529, -0.7298, 0.6143, 0.9493, 0.7366], tint: 1 },
    inn: { box: [-0.9487, -0.8151, -0.5411, 0.9501, 0.8139, 0.5299], tint: 1 },
    ladder: { box: [-0.1498, 0, -0.2655, 0.1498, 1.0009, 0.2655], tint: 1 },
    lamp: { box: [-0.2806, -0.9508, -0.1548, 0.2808, 0.9527, 0.155], tint: 1 },
    'lantern-post': { box: [-0.2039, -0.4758, -0.0623, 0.2, 0.4758, 0.0598], tint: 1 },
    'market-stall': { box: [-0.9623, -0.7956, -0.5933, 0.9394, 0.7897, 0.5915], tint: 1 },
    'market-stall-cloth': { box: [-0.4899, -0.002, -0.3383, 0.4886, 0.7885, 0.3353], tint: 1 },
    'market-stall-herbs': { box: [-0.4908, -0.0011, -0.2927, 0.4869, 0.8699, 0.2862], tint: 1 },
    milestone: { box: [-0.2972, 0, -0.2459, 0.2972, 1.0005, 0.2459], tint: 0.62 },
    'mooring-post': { box: [-0.4349, 0, -0.4325, 0.4349, 1.0005, 0.4325], tint: 1 },
    'mossy-stone': { box: [-0.9493, -0.7389, -0.8854, 0.9514, 0.7405, 0.8856], tint: 1 },
    'notice-board': { box: [-0.9522, -0.862, -0.3117, 0.9443, 0.857, 0.3005], tint: 1 },
    pennants: { box: [-0.5004, 0, -0.062, 0.5004, 0.8763, 0.062], tint: 1 },
    picket: { box: [-0.4998, 0, -0.0877, 0.4998, 0.4565, 0.0877], tint: 1 },
    'potted-shrub': { box: [-0.3405, 0, -0.3373, 0.3405, 0.9968, 0.3373], tint: 1 },
    'rose-gate': { box: [-0.3818, 0, -0.1155, 0.3818, 1, 0.1155], tint: 1 },
    'rowing-boat': { box: [-0.1842, 0, -0.4997, 0.1842, 0.3076, 0.4997], tint: 1 },
    sack: { box: [-0.4403, 0, -0.3406, 0.4403, 0.9991, 0.3406], tint: 1 },
    'sign-apothecary': { box: [-0.4804, 0, -0.1137, 0.4804, 1.0012, 0.1137], tint: 1 },
    'sign-bakery': { box: [-0.4839, 0, -0.2055, 0.4839, 1.0018, 0.2055], tint: 1 },
    'sign-smith': { box: [-0.474, 0, -0.1121, 0.474, 0.9996, 0.1121], tint: 1 },
    'sign-tavern': { box: [-0.4801, 0, -0.1912, 0.4801, 1.002, 0.1912], tint: 1 },
    'stair-grand': { box: [-0.4751, -0.2535, -0.4998, 0.475, 0.2531, 0.4999], tint: 1.35 },
    'tall-rock': { box: [-0.3056, 0, -0.3434, 0.3056, 1.0012, 0.3434], tint: 1 },
    tavern: { box: [-0.7568, -0.6497, -0.9491, 0.7495, 0.6636, 0.9486], tint: 1 },
    'terrace-wall': { box: [-0.1287, 0.0001, -0.4995, 0.1261, 0.5367, 0.4997], tint: 1.35 },
    'town-hall': { box: [-0.9541, -0.9151, -0.809, 0.9166, 0.9289, 0.8058], tint: 1 },
    'tree-cypress': { box: [-0.0908, 0.0002, -0.1064, 0.0992, 0.9877, 0.0955], tint: 1.4 },
    'tree-square': { box: [-0.4642, 0.0007, -0.4321, 0.4876, 0.9387, 0.4469], tint: 1.9 },
    trough: { box: [-0.1772, 0, -0.5003, 0.1772, 0.4147, 0.5003], tint: 1 },
    'wall-lamp': { box: [-0.338, 0, -0.216, 0.338, 1.002, 0.216], tint: 1 },
    'wood-shed': { box: [-0.5014, 0, -0.3291, 0.5014, 0.7446, 0.3291], tint: 1 },
  },
  letters:
    '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ#$%&()*+,-./:;=>?@[]^_{|}~',
  stands: {
    apothecary: 'P*wO*wYJK1%KY5,}H#LF',
    bank: ',>xJXr,$HM-%5%+D{N>6',
    barrel:
      '*X2TQ9U&9+[Vb0._Q2**6|,8U[a&)Mb0Q^P2-+5Z/7U&9NX*80==L3,{3|LaU[aJKX80==L3~#2ZP9U&9NN&50&TAI{8NT3U&9R.X50/PM5KMaS{3U[aV$U50J}w^=9O;4U[a&$R50+O|4=,6Z@6U&9Y,E0=%I7?,a/O2U[aMTG0=*R7/V6}?8U[a**J1{?o&V>5L*8{M4U&9*.S1{?o&J;5_Z8K[6U[a*=+20%~~a.?3,:8U&9%-?20UV|a(4V&9U&9{M*50QK$5:Q1X>aU[aI#>50=U%5_^6+X8U[aMP^5{?oJW~4R&6.{6U&9=OI6{?o]L[4;?4TQ8U&9I}*70IQN2VY6L>8U[a=,,70IM{1',
    baskets:
      'O}9*.2YVaR%(50]N(3#Ka}S2YVaM>S1{?oJK.6KOaR]1YVaUX/10U$/cQR4[Z9YVa=U-20[LS8UZ5X?8YVaMVQ4{?o]J+5MSaUS1YVaM][80M$|1UQa>)1YVa.X{80+OG',
    bench:
      'SO3XYj%-jJ~SanX-.1U^4&Ij%-jR+)9nVTP4),e[Md%-jJI(7n?T%7K-j{p%-jRQ}5nVMD]_i.T5%-j+}+2nKY.1(/h-)8%-j>SW2nNI%1.-i,P6%-j]>V2n?(Du&-j%-jVQn#?o)T+6ULiT.7%-jRNkn>W-1N}iXL5%-j@JenI|_1u%-j%-jUQnn?^*aM=gWTa%-jU/}3#?oTT=9VLd^-e%-j.JW4#?o+YI4WMd~,e%-j[@|4#?o>(U6WMd~,e%-jU]/6#?o|IR8>-c_If%-jMU{6n:;K9|&3.Vj%-jM?%8#?o+}U6N#a{-g%-jWQN9nMRU5',
    blacksmith: ';(DYT6WIE|)+8S[t,)X1',
    'broken-fence': 'Y~lT@6,InRW{a[X3U}^4%,hX[e,In>WZ7[X3)S=8',
    'budget-inn': '~WHOW5U/H@/>b(LCI.$1',
    'cat-bench': '}MdX=bS,hV$;43%+)3U:f.}7S,hZ(N43%X#8:@g]Q5S,h*U:23%R}8{+hTnS,h{I,b3+[L1',
    'crystal-lamp':
      'O1:}v:}v|QJ80%+Z2O1;}v:}v+#[70*OS3O1:}v:}v>}k{?oJKWcO1:}v:}v>}k{?o+*#8O1:}v:}v=}k{?o&TKbO1:}v:}v=}k{?o&P$7O1:}v:}v=}k{?o&--5',
    enchanter: '0P)mO)mTZ#8Y_l%]@2',
    'explorers-guild': '(RY10(RY1RI^bM,V1LZW2',
    'flat-rock': '#)eX|7,*g&JZb0&>R6,)b.^b,*gRS:80MZ(9@=9LZd,*g/_$80+S~7{#4L}f,*gZ%P30Q:*c',
    'flower-box':
      '%X5+Ia*Xb]P^70+Y%3)[5/=9*XbNN>70=*@3%X5+Ia*XbJ#%70|IR4)[5/=9*Xb]VW70QU)4=}a#{2*Xb/;W60&>|3=}a#{2*Xb>Y/50J{>3*ObXO2*XbZK}1{?o&|W8}Tb]X1*XbRU:10.VZ7*ObXO2*Xb+SP1{?oVX&8}Tb]X1*XbJQH0*:V7]Rb%;1*XbY,E0U&(8*ObWO2*XbI{E{?o+M)8(LbI&2*XbYQ#1{?o+Y^6*ObWO2*Xb[+:1{?o/&Y8]Rb%;1*XbMR;10{MZ8IIb,@2*XbQ:>10V)X4(LbI&2*XbQOS2{?o|M:6M{aLO3*XbQW.20%@UcM{aLO3*Xb.TJ30{OQcM$9{V6*XbI#>50.]L4M$9{V6*XbQ[W60QI&4J?6{M9*Xb=U,60%/$5LJ2*Pb*XbM>{60.XGJ?6{M9*Xb%TL70[L[4',
    'flower-bush':
      'Q]aQK7O|cZ#Pa0[;#3{Z5K>bO|c]/O80R[{2;Ua~[7O|cR?.70*=#5=_c[DO|c&&=60%]$2L>b_Z5O|cV]&60{(,9(E:_cO|cVNU4{?oJ{P7^_7%SaO|cJ?=30Y#W7{{b~~4O|c|:K2{?o/;J8X@b|U5O|c&;]10YQ/7@~a]@6O|cZII10YKX9(N3V*cO|c=Q]1{?o&+L8/Vc=}3O|c{{#30Y.:8*@c;@1O|c{OS4{?o|}R7*=6?JbO|c.|#50Y.O4;_6Z|aO|cY?I7{?oN][8W{c)uO|c[|-70{%M4[{4T}bO|cI,$80IM{1J}7?QaO|c.V)80N]CN*8O;9O|c%>-90*:%4P(4*NcO|cMT-a0+#I1',
    fountain: 'U+t0U+tX2MQt2',
    'goods-cart': '.Pk|Sa,-mJU]a2JO;5)>cP:i,-mU-Z7}?o/V*4JIl@#8,-mI=%82.;K4',
    'house-a':
      'U-8~(HOYI1&.*8SSG]&T2}|l$/E(RK1ZIZ7:~H_||4-%m;;B[_H|ON7^?FS-R5X)3KXE[&E-P|6M*C>}+2&.3{/F{[FNX{6Y[D-/N2SI3]}G%LHJP{6UIFY-K2NTsV$p=IC-]/5UQA%QJ4/Qs.Qs*^DN.%5O}B=..6Z@tY@t*OG;UP5WNE*.V6?~F;Yk[/K1|>W3}R+1||R8V{FQZ7=*GT:{2.(E[{,6S;G/[i[/K1$NZ2}R+1@?^6M:I1XZ7[UJ1>;P1^_)1&,M7_@K1L_a[KM1/VDM>J1M#]8[@GI=9[_HW~x?+(1X.Q7^:J1,*bQOL1UP]1U/+1PIN5%MF_S7Y=F}MY2I=D:Q{6UWK1O=8QOL1^{Z2U/+1J@*8#PD__6I?D}J[2[]BM=^6}PCWRpO>J1M=|2SX*1~$%4)QG[]i(RK1M/L3:~H(JW8Q?rS,yOYI1(OP4OJ)1NKX3):5((EI{E[&:5#|C:SN5OIw(Sz(,L1WS)6.M,1~]{5S=e.TJ1(,L1^(:6=VJ1Z[>2&|6YYDM~D}Z}6%KC^P#2@L7QQE%@E^&R7M]CK#E=QqQLC(RK1:QT7,?*1P.~4L~g#&GO>J1}MI8W*HKM[3W(gQOJ1[KM1};(8M>J1T,)2=~6.OK1[/K1}T;8K$I1XLW1NS5(~I1[UJ1IR@8}MH[(l',
    'house-a-far':
      ':T4/+E%@E~%=b,[C])X4{O4$*DI?DXL=bW]B+Q@4-#f)KI1[/K1RP/b%#I1%R|4~&qZME[KM1$SPb(=J1}@L6?XAP)i%@E--(a,[C$W|5+%d|.J1(,L1+%XaQVJ1OXK3:PAJ$iY,E~[Na}-C@MQ6~Um@XCOYI1VPKa:RG,$T4P&p+*C(RK1-X|9M~HO)^7/~m)*DO>J1J&>9?)HWT:4MMw~Vn%/D$Q$9I>BX~K7(>wX@n[&E@]M9,)C;XY7@KmR}B[_HJI-8Y?FII,6O,6>-F*OG/P~7[ME^YM9YL6LYCM]C-{}7#}AKZ*9][lXZD[JJ1@)W6}]G}]Ta]Yj+}yM~DN:L6IKCK^/a%=E$Yg[_H>_}5U+(1|&Qb))k~JB.XGL|[5%VE%|Kb:&G/Pi(RK1;-S5I?*1+S&9LVqLTu.LE$|V4WOCW/}9/?r)}v.XGR[~3%VE^NVa}$G@KhO>J1|>{3:W*1@ZKcT{DX&8%@E@R.3,[CY?JcWPFJ*gOYI1)W%3,I)1RTUc%QI1-_i[KM1X*T3#),1@PYaK@2X~D.LERZ/2WOC[Q%bK.2-;B.@B$=-2O~z}L_b:[J1_[8[/K1][J2YR+1${+a+IJ1ZW6I%J1ZU)1STHK-_aJ$FT[5{[F_TJ1^@D:P_aIOJ1]=3[UJ1/QDW_)1$W=aYZH:/6[_H=>zU+(1;J.c.MHIX8[_H}.FU+(1ZN?a?RJ1K}6O>J1{-I3:W*1+;Wc({I1%:8O>J1#|N3:W*1&LZa={F.(eOYI1?-N4,I)1$.{b%^C$%5UTDU_?4,O#1)?Yb}XCTZ5*=CWRR5I/Z1)S&b}+D]*5M~D#N.5{[#1RO)b~KA^[pOYI1O@T6:RG*~=8=TgQWC[-FKP$6M#%1T*,aO^f}TD.XG%*_7%VE={^7,Uf=[B%@EO*M8,[C,VV8ZZq%?xY^G:--8M@E#XY6{{i=@CIQH%^V9MMFM:Q7K~h{]A*IFUK*9SJDQ@,7S~gK[y*=CW,:9M^A,MJ8.;m>XAY^G})IaM@E}?T4:#a(NHOYI1Y.Qa:RGV,-3#XlZPy=UEK&Sa}WC}{]3:=n?QzQ%G*=Ta:Q&1]Y,6%&DQT6M~D,#WaIKCKZM2,.nV]B.-I1QQ&a.%GK_$3[]a*{I1(RK1{Y>aM~HX_$1W(EU#6*IF,U?aSJDQJN2ML3._HYII1%[@a:^FO.y?>2Q+D%/D?,]aI>BWOT1;^m{Xu=IC.+Tb[PA.>P5P*fU(EMZH,)}b=UF[QY4}[e[>H(RK1M%UcM~HJ>T3{#7SRI1([I1?:$cK/G;JM2$%5%^CUTDY^+c:XBY~x',
    'house-b':
      '%|j+|AS~F/{~7UJv~II4PUl/;zW+FJ#]7I=u%SY4:Nx,^8MVyJ:{5WXp;.P4:TD_W7,|DLI.1{VS1X%>8}Kz&V4*WzV}Y1{MqWWJ7WKC*P7?;CQOY1O#R1V~?8)KDUO6.)D*]Y1=RtSO@8^)EUR9W+FKV_1{(T1$SO7#:s(Xj=,yO>R6#+p(ZI4N%nKWv=ND*%N7%{s=@W5',
    'house-b-far':
      '>Qd_:B,|D;OPc(%t%M}3N@lZ~w.)DL_.aUPtI)K7T_k-|zW+FP[W9#/uYT=5@Rt+*hIMyJ.&6(Op.Q}8Y+CR(fW+FJ~I5W%T1-*?b;XyXV7%NzRL,4I{p{L~b(XAN*f.)D~*V4Q}R1X[Ja{,FJ+5S~FT%:1*>T1_>.c_*x)-9Y{yP?T1W>p(R*cKMFMW6W+FWN|1W%T1NM/cI[E*_7W+F?IL2W%T1NU>aKKeMMx[|zQ(|6=VP1|@>9+KxW:l.)DIX~6UPt#(.aK@k,[uYQB:R>9ISQ1~P%7K^9*@ES~FS*.a.}u_[+2V(mO^t%ZBS-[a?+r^IL6Q&d#>DS~F:JIc.}u|~X4R*dOVz.@BM_YcQ_r.S$3V)4^Rw[)w[.+cQIo,^.1',
    'house-c':
      '~|2S>x{^xP.}6MXwJ(Y1J#qV?n.)zR?W6({x#.-3=]q>>nI^zPR@4QSy@T#5M,y/?g^$CZ>N4[&Z1&X]7VYx{^5{^xRJ/3MXw,V[6KQz-(f^$C):Q3[&Z1J&)6]UzNR8USA&&]2=+yW_#8UKy},8%Nz#&J1KWW1)WU5=,zVU6{OA[J+1*(y}VJ7K|u^Zh=&z,M]4,/W1JQ%7Y+mMZr=&zOY+5,/W1+,,4L}5Q?xMVy?QQ7#=wQ{/1>~d^IzW;B[$W8[~z%JJ3',
    'house-e':
      '^_z^M7*,A>*?8=^y)=%1Y*z#&2Q.zZ;I7Y}x#LT1(}p(=oI^zXS$6=Py;IO6Q%8ZYAKXB-:>1=+z}=?8TOj?Qv*,A{S[3./X1/~R6>|pKYnY{y#V^3KUx#-]5]|h*_v*,A(}^3./X1]WJ8@)f>>y,LC}X_3=UA#)J8]+uR:m,LC%XZ4=UAM+T3|Oz($b?}A^_L7SSz|}~1J:x{VcI^z.NT8=PyVZW3P_y&K4%Nz,_[8=%x(#V1',
    inn: 'S)V1]&gS]X1Y:W3Y?M1{;-b',
    ladder: '=+dWOn[[qR{(a0M)#4#(h^Wk[[qR(>40{YOa:^mQJe[[qIYM3{?o+,}5^}9T{o[[qI(@80M/V3',
    lamp: '//jU3./j$#ZcK;iSS2$,j>:1./jP&XcK;i+{K1$.j[J1./j]$XcK;i,}s>.jME./jNXUbK;i?Qn@+j]]1./jZ}TbK;i;_K1~,j$*1./j@@@aK;i>)B-Qj[V4./j;(JaK;iQ#T2+.jOH./j+WR9K;i:ZkZMe=;d./j-=^8K;iI(.8/PfI)c./jV,+8K;i{]L7$/jOk./j|-R8K;i^+8T/jKr./j@SS7K;iQNa]^dY|d./j>+Q6K;iW}R6/.j{F./j>Q;5K;iUXcP%f(Pc./j>L:5K;iIO&4/#aO:g./j|-$5K;iK{;8TQ9&Zh./jP&@4}&HNLM9Z,j%;1./jL}W4K;i^^g]%d[We./jPN{3K;iM#P4|Lj$>4./j)~.3K;iP}DJ(g%;a./j&?T3K;i.+N2$.cOLf./jLM?2K;iQ?V3-#5O{i./j/^*2K;iWW}8>#4&Pj./j~UHK;i_=S4M{dN{d./j$,AK;i(XAM{dM{d./j)XAK;i$,AX#3(Yj./j>-sK;i{Y;3TB^.j./jX_kK;iOSNbJT1{-j./jN]kK;i#O(7?&1O-j./jOPlK;iYYT6WO1Q.j./jMRlK;iMNR8%xI/j./jUTlK;iKIZc(Z2Q)j./j.)nK;iITW4N{dN{d./j(XAK;i#,AN{dM{d./j#,AK;i)XA=#4&Pj./j^|GK;iZ[S4%J4UTj./j#|M2K;i*]Ka,%2U.eY]e?]O2SNeI|>c%;aI(g./j#*Y2K;i[/.3(UbNNg./j:@&2K;i]N+3M>5]@i./jY>;2}&HNU{8W-eSPd./jW:]2K;iM|*2W]e|_c./j=*U3K;i+_]2?IcZ+f./jQ+[3}&HR?}4[]dY}d./jUUJ4K;i[XK4KR6%/i./jMSL4K;i./Sc(YjX#3./jQ-M4K;iPJwY,j%;1./jY~W4K;i%)g#S9XYh./jSV[4}&HR-L9M>dKLe./jU)T5K;i{,Y5OWc_Wf./j}NW5}&H@=-6{KeT>d./j^ZY5}&H;#T5O)j_Z2./jSTZ5K;iP#tK(bW}f./jS++5K;i}(=7=RdK+e./j=R#6K;i};K7*[d/~d./jIKS7}&H/~V7%Ud,(e./j=>(7K;i#OR8#KcO*f./jKX,7K;iY}?9S%c|Rf./jS)/7}&HR=Y9=*gR-a./jKR]7}&H@(J5:*gW-a./j,J/8K;i^O*5^}i[Q5./j}.~8K;iUT%2(/jYf./j,[K9K;i}_6I-j$)1./jIQMbK;i&VC./jU3./j%#ZcK;i?^1',
    'lantern-post':
      '!=:uUO3[R6+L3SWv&rRT60*]uR#Zb=LeKQO3!K~t:(2LU9>Z2=Yv=wWV90ULu$>_6[MeZUI4!WPvUO3-N3-N3SWv[dUO30SWvYV]b=LeY*Z2',
    'market-stall':
      ',^c>J2.JdKIW1YYa_=.2V:9];8.Jd*K_1YYa#+r&KbI{6.JdKVI2YYa#TN3-T2{[c.Jd,/-3YYa[+tU;2M>c.JdKX?3YYaJ}N1UJdIk.JdM||6YYaPIzVJdJk.Jd%&:7YYaK-g',
    'market-stall-cloth':
      '[+o>N6{Wp:&Z1U2*?@1*[7ZMo{WpIO]1U2&/)1[#d(&l{WpU?T3U2KKL2%PeWIl{Wp,J,3U2J&?1SWp{C{WpO.Q6U2-@zTWp|C{WpOJ;6U2}_d',
    'market-stall-herbs':
      '@Z4]}o?XpI>_1U1;RA#=l:Kd?Xp[-L2U1O~_1~Uc_Pm?Xp:[Z2U1%+J1:(k[_e?XpI%P3U1;SY2{N6.,o?XpUS*3U1%%#1MXp}C?Xp:R|7U1]YA',
    milestone: 'M=8TQ3{U9>Sn0[]}bQ@6=W6{U9{K+8{?o>*{8?M9T]1{U9.NZa0I:5',
    'mooring-post': '^N7:I3==7M-$b0%N.3}+7;)1==7.|/b0]V.1*Z7;U2==7QU{b0{#d*Z7:U2==7{($c0RWF',
    'mossy-stone': '!Uz*f[z|aUO1Nb)B0{AU?qOcS)S9',
    'notice-board': '?+eQ%4MTf?XM1%Od-}+3',
    pennants:
      '#[z:}D?/R1RS;40./S4?/R10?/R10{?oN>{6?/R10?/R100[+@6YKF)+y?/R1{{~30U;>4{~DI@z?/R1QI&4{?oV@}4',
    picket:
      '!QUi0+Ti0:-m0?~f0WIg)~_82J=Q9!V{l0L|l0:-m0WIg0@~f)P^82L.=8!QUi0+Ti0:-m0?~f0WIg/;&82R~,9!IPd0+Od0:-m0?~f0WIgR.%82|S.8!V{l0L|l0:-m0WIg0@~f@-J82)O+9!IPd0+Od0:-m0?~f0WIgTT|72J-P9!QUi0+Ti0:-m0?~f0WIg~IM62ZM{5!V{l0L|l0:-m0WIg0@~f~QK62$I%5!QUi0+Ti0:-m0?~f0WIgN>/52+XW6!IPd0+Od0:-m0?~f0WIg//.52V-X5!QUi0+Ti0:-m0?~f0WIg;$W52U/K7!V{l0L|l0:-m0WIg0@~f;-U52S>(7!V{l0L|l0:-m0WIg0@~fT/R52_(U6!IPd0+Od0:-m0?~f0WIg;UN52Z~^5!QUi0+Ti0:-m0?~f0WIg]P{42M#.6!IPd0+Od0:-m0?~f0WIgZM_42YO-7!V{l0L|l0:-m0WIg0@~f~L%42?S:6!IPd0+Od0:-m0?~f0WIg$;X42U?L7!;:60J}o0:-m0.]l0N^5,?W52WM$9!;:60J}o0:-m0.]l0N^5O&&52^JIa!-|t0.J80:-m0N^50/]l[Z,52[,K9!-|t0.J80:-m0N^50/]l{?_52{&Qa!R[40+}h0:-m0.]l0N^5Y?~52S+P9!N(f0%]q0:-m0V,j0]VbO_K62Q*^2!+Ym0${c0:-m0[Vb0V,jWWO62=#W3!R[40+}h0:-m0.]l0N^5#XQ62K(_9!_Mg0VV90:-m0[Vb0V,jW:#62U?/2!+Ym0${c0:-m0[Vb0V,j#:.62{W-3!_Mg0VV90:-m0[Vb0V,jIWL72(VK3!N(f0%]q0:-m0V,j0]Vb#-L72*Y%3',
    'potted-shrub':
      '*Yd~,1[%dN-Ic0[;U2IRd?/2[%d&;S90J?D^%3@Id[%d&-K50N+S4[^4)*c[%dJ^|30Z#R2.~3Q^c[%d|:Q3{?o&TY5[%d0[%dNT)10J*L4S&9M+9[%dIM>40=.P1:*cY^4[%dM;[40%|PbQZaZ+8[%dUJ?5{?oZ*|3(@aIK8[%d[&,60*UM6',
    'rose-gate':
      'SXf;Wf*:l>|Q80~{_8SXf;Wf*:lR~Y50XV-5SXf;Wf*:l|Z-40W%X7$-5||k*:l^KM60.))9;?iV]a*:lQI>60{J^2',
    'rowing-boat': ']Ty%W8:TzI^Wb3VT,2',
    sack: '?/8-Z1=?8/VM90UJY2OQ3$Q8=?8ZQT40RW(1MJ8;+3=?8/;&3{?oZ?^5}P2-(8=?8**P2{?oV|~4MJ8;+3=?8UL_30YS-8OP8%T3=?8U+P40.+Ua',
    'sign-apothecary': '*_c0*_c[>Y4*:l{OA',
    'sign-bakery': 'Q_c0Q_cI:u%&K1VN]4',
    'sign-smith': '#{c0#{c+IW8*:lMTh',
    'sign-tavern': 'K_c0K_cV-N5*:lR}(3',
    'stair-grand': '!Q|/1000{Q+1000U,N1e[)hR$R4!.ZE0,YA0{Q+10TQx0?]A=L[2[)hX@N3',
    'tall-rock': '*TaL|c#(gJQ{c0I[U1&Oe&(8#(g]J:a0=U>3MRf^#6#(g]+@6{?o/)Jb',
    tavern: '$UM1))i*;P1-{L5(,x;}|1',
    'terrace-wall':
      '!&Pk0,,d0MRK10>$)10_~T2JL(6d-K.9!&Pk0,,d0MRK10>$)10_~T2JT~4d_~Y7!&Pk0,,d0MRK10>$)10_~T2J$%3dP|N5!*#b0O&l0MRK10NVE0?#lT_T2d&^T4!K;60IZn0MRK10Z^H0(+c&.W1d/).4!::10^To0MRK10T)J10MQ3~[ed)T[4!JZ30KMo0MRK10-QJ10)X6M-tdP;?4!PW80{]m0MRK10L_G0],fS?.1d/|)4!V_c0?-k0MRK10J;C0PQoY>*2d-$M4!-_g0I(h0MRK10+[w0~:v:@X3d-K&3!&Pk0,,d0MRK10~(p0][B?ZI4dT~:2!+#b0P&l0MRK10}&#20--U1?-%5dP~_2!+#b0P&l0MRK10}&#20--U1{N^7d$LQ4!+#b0P&l0MRK10}&#20--U1M.Tad;P%5',
    'town-hall': 'UY$1&Yj:T(1_T-1M$|1~XZ5',
    'tree-cypress':
      'SX>1KX3##>1PXLdx%T8[}b+>,1[>-1N(^cv=UtU}8@[+1}Z,1;U^cvNZI1WV(1$:n}Z,1)$(av]TI1V:f;S)1OK+1/|QatLU%2(Q?1^(6#%?1R)U9xY%R9>$8#]:1WW;1>TP9xQZ{6%~U1&~COK+1&*_8tW+{2U[H?XR1OK+1L^/6t*@S6_#,1>JaQO-1V+W6v&~^1S[K1RIX1WW;1&,Q6xT@W2T&G~XW1SQ.1/.X4v#K]7UX.1$T7S;.1;/sS?oT|,bTXv=&*1WW;1~NsQ?o@}OdJ]jJ:(1O++1V}rS?oX$)7;:GY?Y1UU:1N~pQ?oN=~7KUsOT+1W@:1M{rQ?o-[P6-YQ1[?J1O++1:YsS?o|^M8@]F&-#1WW;1M#sxU#KdP;A/>#1S;.1{_sS?oRV-b|DIS/1US/1.-*3S?oZQ_4OUu-^&1K(.1(/U5v^LO8&NO1>=N1Q-,1%J^6v#:]6#}(1&;kQM,1?^N7vKJS8X:V1M$M1WW;1S+S7xW-,9]~e^)+1QO-1^~V7vW>,8~;Q1V:U1##>1#PU8Q?o>,NaUW:1%ScWW;1.R^8xY%,9[%L1V[X1YY=1?@;9x/T@4>{f)T*1QM,1^.MavJ>R4QRR1-?S1YY=1}(Tax-)w-LrU./1#%?1{=IdxVZM1JTC$(*1#%?1,)Ldx}{7',
    'tree-square':
      'IYX1%JcM+Y1N[Ma:,4>))3R|$1P_jO}(1/(Q3(,4IM.1JVz%$Q1#R$1+IK3,,4;V[1[F):J1}:J1P.K2O-4LMU2,_I1]Sm?MO1/X*1I-4=LM3*UESSJ1M+Y1Q.@4,ZtL*>9&}X1N*8M+Y1Y)P9,Zt;;]5',
    trough: '=&2>.oS?o]-=b2|KJ4]{3&%oS?o+M)82.$V2&[6L[nS?o%R#42[@OcU,n-*7S?o{#*62J[]1',
    'wall-lamp':
      'QU7?^3{S8JUI8URmVTP3UL7-S4{S8]V_7URmM_)3ZR8Rx{S8&>X7URmJ,-1JN2?}7{S8>U,6URmJOI4S(5TO6{S8]/^5URmIU%3($5.Q6{S8>Q:4URm/X|4;%1NN8{S8N>(3URmM_Y6I_1VJ8{S8|O)2URmI*K8=HUQ8{S8JY}1URm*Y$7U&1IN8{S8&)CQIL1+M)8:Z1.N8{S8{U#1URmQ}&7+V1XO8{S8{#I2URmQQV8|?1SK8{S8[|(2QIL1]&,6|I4^Q7{S8YU%4QIL1>:S7)X6%T5{S8*SO5QIL1&_)4;+4=]6{S8IQ)5URm{.|3>,6R|4{S8=QZ6URm[$.5-N8~Z1{S8II[6URm%TZ1].7PL3{S8{KI8URm%@-2',
    'wood-shed': '-{8,Kn{;o]/^50/P[2SYoLQ4{;oJI]20Q{M7{*d(/k{;o*:P60.>TbYTi+/g{;o.]{6{?o/P/5',
  },
  lots: [
    [4.8236, 22.693, 3.351, 5.2, 4.4],
    [-6.3948, 22.3013, 2.8623, 5.2, 4.4],
    [10.8917, 20.4844, 3.6303, 5.2, 4.4],
    [-12.2941, 19.6747, 2.5831, 5.2, 4.4],
    [-20.4844, 10.8917, 2.0595, 5.2, 4.4],
    [-22.693, 4.8236, 1.7802, 5.2, 4.4],
    [22.3013, -6.3948, 4.9916, 5.2, 4.4],
    [-16.9674, -15.8224, 0.8203, 5.2, 4.4],
  ],
};
