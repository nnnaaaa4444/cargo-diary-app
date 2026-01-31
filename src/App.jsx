import React, { useState, useEffect } from 'react';
import { Plus, Menu, X, Check, ChevronDown, Trash2 } from 'lucide-react';

export default function CargoDiaryApp() {
  const [activeTab, setActiveTab] = useState('일지');
  const [year, setYear] = useState('전체');
  const [month, setMonth] = useState('전체');
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [showYearInput, setShowYearInput] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showCat, setShowCat] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [data, setData] = useState({entries:[], fuel:[], maint:[], exp:[]});
  const [loading, setLoading] = useState(true);
  const [longPressTimer, setLongPressTimer] = useState(null);

  const cats = ['차량유지비','접대비','기타매입액','소모품비','임차료','급료','제세공과금','지급이자','기부금','감가상각비','지급수수료','복리후생비','운반비','광고선전비','여비교통비'];

  // Firebase + 로컬 스토리지 하이브리드 데이터 로드
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // 1. 먼저 로컬 스토리지에서 빠르게 로드 (오프라인 대비)
      const localData = localStorage.getItem('cargo-diary-data');
      if (localData) {
        setData(JSON.parse(localData));
      }
      
      // 2. Firebase에서 최신 데이터 가져오기 시도
      try {
        // Firebase Realtime Database에서 데이터 읽기
        const response = await fetch(
          'https://cargo-diary-bdc80-default-rtdb.firebaseio.com//user-data.json'


        );
        if (response.ok) {
          const cloudData = await response.json();
          if (cloudData) {
            setData(cloudData);
            // 클라우드 데이터를 로컬에도 저장
            localStorage.setItem('cargo-diary-data', JSON.stringify(cloudData));
          }
        }
      } catch(cloudError) {
        console.log('Firebase 로드 실패, 로컬 데이터 사용:', cloudError);
      }
      
    } catch(e) {
      console.log('데이터 로드 실패:', e);
    } finally {
      setLoading(false);
    }
  };

  // 데이터 변경시 로컬 + Firebase 둘 다 저장
  useEffect(() => {
    if (!loading) {
      saveData();
    }
  }, [data]);

  const saveData = async () => {
    try {
      const jsonData = JSON.stringify(data);
      
      // 1. 로컬 스토리지에 즉시 저장 (오프라인에서도 작동)
      localStorage.setItem('cargo-diary-data', jsonData);
      
      // 2. Firebase에 백업 저장 시도 (온라인일 때만)
      try {
        await fetch(
          'https://cargo-diary-bdc80-default-rtdb.firebaseio.com/user-data.json'
,'
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: jsonData
          }
        );
      } catch(cloudError) {
        console.log('Firebase 저장 실패 (오프라인일 수 있음):', cloudError);
        // 로컬에는 저장되었으므로 에러 무시
      }
      
    } catch(e) {
      console.error('데이터 저장 실패:', e);
    }
  };

  const getCurr = () => {
    const m = {'일지':'entries','주유':'fuel','정비':'maint','지출':'exp'};
    return data[m[activeTab]] || [];
  };

  const getFilt = () => {
    return getCurr().filter(i => {
      const d = new Date(i.loadDate || i.date);
      const itemYear = d.getFullYear();
      const itemMonth = d.getMonth() + 1;
      
      if (year === '전체' && month === '전체') return true;
      if (year === '전체') return itemMonth === parseInt(month);
      if (month === '전체') return itemYear === parseInt(year);
      return itemYear === parseInt(year) && itemMonth === parseInt(month);
    }).sort((a,b) => new Date(b.loadDate||b.date) - new Date(a.loadDate||a.date));
  };

  const save = () => {
    const m = {'일지':'entries','주유':'fuel','정비':'maint','지출':'exp'};
    const k = m[activeTab];
    const n = {...form, id: editing?.id || Date.now()};

    if (activeTab === '일지') {
      const f = parseFloat(form.fare||0);
      const v = form.vatType !== '제외' ? Math.round(f*0.1) : 0;
      n.supplyPrice = f;
      n.vat = v;
      n.totalFare = f + v;
    } else if (activeTab === '주유') {
      n.efficiency = form.liters && form.distance ? (form.distance/form.liters).toFixed(2) : 0;
    } else if (activeTab === '정비') {
      const p = parseFloat(form.parts||0);
      const l = parseFloat(form.labor||0);
      const pv = form.partsVAT ? Math.round(p*0.1) : 0;
      const lv = form.laborVAT ? Math.round(l*0.1) : 0;
      n.total = p + l + pv + lv;
    } else {
      const a = parseFloat(form.amount||0);
      n.total = a + (form.includeVAT ? Math.round(a*0.1) : 0);
    }

    setData(prev => ({
      ...prev,
      [k]: editing ? prev[k].map(i => i.id === editing.id ? n : i) : [...prev[k], n]
    }));

    setForm({});
    setEditing(null);
    setShowForm(false);
  };

  const del = (id) => {
    if (!window.confirm('삭제하시겠습니까?')) return;
    const m = {'일지':'entries','주유':'fuel','정비':'maint','지출':'exp'};
    setData(prev => ({...prev, [m[activeTab]]: prev[m[activeTab]].filter(i => i.id !== id)}));
    setShowForm(false);
  };

  // 롱프레스 이벤트 핸들러
  const handleTouchStart = (e, item) => {
    const timer = setTimeout(() => {
      if (window.confirm('삭제하시겠습니까?')) {
        del(item.id);
      }
      setLongPressTimer(null);
    }, 600); // 0.6초 롱프레스
    setLongPressTimer(timer);
  };

  const handleTouchEnd = (e) => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      setLongPressTimer(null);
    }
  };

  const handleClick = (e, item) => {
    if (!longPressTimer) {
      setEditing(item);
      setForm(item);
      setShowForm(true);
    }
  };

  const filt = getFilt();

  const getStats = () => {
    if (activeTab === '일지') {
      const collected = filt.filter(e => e.collected);
      const uncollected = filt.filter(e => !e.collected);
      const totalSupply = filt.reduce((s,e)=>s+(e.supplyPrice||0),0);
      const totalVAT = filt.reduce((s,e)=>s+(e.vat||0),0);
      
      return {
        total: { count: filt.length, amount: filt.reduce((s,e)=>s+(e.totalFare||0),0) },
        collected: { count: collected.length, amount: collected.reduce((s,e)=>s+(e.totalFare||0),0) },
        uncollected: { count: uncollected.length, amount: uncollected.reduce((s,e)=>s+(e.totalFare||0),0) },
        supply: totalSupply,
        vat: totalVAT
      };
    } else if (activeTab === '주유') {
      const totalSubsidy = filt.reduce((s,f)=>s+parseFloat(f.subsidy||0),0);
      const totalAmount = filt.reduce((s,f)=>s+parseFloat(f.amount||0),0);
      return {
        subsidy: totalSubsidy,
        total: totalAmount
      };
    } else if (activeTab === '정비') {
      const partsTotal = filt.reduce((s,m)=>s+parseFloat(m.parts||0),0);
      const laborTotal = filt.reduce((s,m)=>s+parseFloat(m.labor||0),0);
      const total = filt.reduce((s,m)=>s+(m.total||0),0);
      return {
        parts: partsTotal,
        labor: laborTotal,
        total: total
      };
    } else if (activeTab === '지출') {
      const total = filt.reduce((s,e)=>s+(e.total||parseFloat(e.amount||0)),0);
      return { total };
    }
  };

  const stats = getStats();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg font-medium text-gray-600">데이터 불러오는 중...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-40">
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="flex items-center justify-between p-4">
          <Menu size={24}/>
          <div className="flex gap-1">
            {['일지','주유','정비','지출'].map(t => (
              <button key={t} onClick={() => setActiveTab(t)}
                className={`px-4 py-2 font-medium ${activeTab===t?'text-blue-600 border-b-2 border-blue-600':'text-gray-600'}`}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-center gap-2 pb-4">
          <div className="relative">
            {showYearInput ? (
              <div className="flex gap-1">
                <input type="number" value={year==='전체'?'':year} 
                  onChange={e=>setYear(e.target.value)}
                  placeholder="년도입력"
                  className="w-20 px-2 py-2 border rounded text-center text-sm"/>
                <button type="button" onClick={()=>{setShowYearInput(false);}}
                  className="px-2 py-2 bg-blue-500 text-white rounded text-sm">
                  확인
                </button>
              </div>
            ) : (
              <>
                <button type="button" onClick={()=>setShowYearPicker(!showYearPicker)}
                  className="w-24 px-3 py-2 border rounded text-center bg-white flex items-center justify-between">
                  <span>{year}</span>
                  <ChevronDown size={16}/>
                </button>
                {showYearPicker && (
                  <div className="absolute top-full left-0 right-0 bg-white border rounded shadow-lg mt-1 max-h-64 overflow-y-auto z-20">
                    <button type="button" onClick={()=>{setYear('전체');setShowYearPicker(false);}}
                      className="w-full px-3 py-2 text-center hover:bg-gray-100 border-b font-medium">전체</button>
                    <button type="button" onClick={()=>{setShowYearInput(true);setShowYearPicker(false);}}
                      className="w-full px-3 py-2 text-center hover:bg-gray-100 text-blue-600 font-medium">년도수정</button>
                  </div>
                )}
              </>
            )}
          </div>
          <div className="relative">
            <button type="button" onClick={()=>setShowMonthPicker(!showMonthPicker)}
              className="w-24 px-3 py-2 border rounded text-center bg-white flex items-center justify-between">
              <span>{month}</span>
              <ChevronDown size={16}/>
            </button>
            {showMonthPicker && (
              <div className="absolute top-full left-0 right-0 bg-white border rounded shadow-lg mt-1 max-h-64 overflow-y-auto z-20">
                <button type="button" onClick={()=>{setMonth('전체');setShowMonthPicker(false);}}
                  className="w-full px-3 py-2 text-center hover:bg-gray-100">전체</button>
                {[1,2,3,4,5,6,7,8,9,10,11,12].map(m=>(
                  <button type="button" key={m} onClick={()=>{setMonth(m.toString());setShowMonthPicker(false);}}
                    className="w-full px-3 py-2 text-center hover:bg-gray-100">{m}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {filt.map(i => (
          <div key={i.id} 
            onTouchStart={(e) => handleTouchStart(e, i)}
            onTouchEnd={handleTouchEnd}
            onTouchMove={handleTouchEnd}
            onClick={(e) => handleClick(e, i)}
            className="bg-white rounded-lg shadow border flex overflow-hidden cursor-pointer active:bg-gray-50 transition-colors select-none">
            {activeTab==='일지' && <div className={`w-2 ${i.collected?'bg-blue-500':'bg-red-500'}`}/>}
            <div className="flex-1 p-4">
              <div className="flex justify-between">
                <div className="flex-1">
                  <div className="text-xs text-gray-500 mb-1">{i.loadDate||i.date}</div>
                  {activeTab==='일지' && (
                    <>
                      <div className="font-medium mb-1">{i.loadLocation} → {i.unloadLocation}</div>
                      <div className="text-sm text-gray-600 mb-2">{i.product}</div>
                      <span className={`px-2 py-0.5 rounded text-xs ${i.collected?'bg-blue-50 text-blue-700 border border-blue-200':'bg-red-50 text-red-700 border border-red-200'}`}>
                        {i.vatType||'전자'}
                      </span>
                    </>
                  )}
                  {activeTab==='주유' && (
                    <>
                      <div className="font-medium">{i.station}</div>
                      <div className="text-xs text-gray-500">연비 {i.efficiency} km/ℓ</div>
                      <div className="text-xs text-gray-500 mt-1">보조금 {parseInt(i.subsidy||0).toLocaleString()}원</div>
                    </>
                  )}
                  {activeTab==='정비' && (
                    <>
                      <div className="text-sm text-gray-600">{i.mileage}km</div>
                      <div className="font-medium">{i.shop}</div>
                      <div className="text-sm text-gray-600">{i.content}</div>
                      <div className="text-xs text-gray-500 mt-1">
                        부품비 {parseInt(i.parts||0).toLocaleString()}원 | 작업비 {parseInt(i.labor||0).toLocaleString()}원
                      </div>
                    </>
                  )}
                  {activeTab==='지출' && (
                    <>
                      <div className="font-medium mb-1">{i.category}</div>
                      <div className="text-sm text-gray-600">{i.store}</div>
                      <div className="text-xs text-gray-500 mt-1">{i.paymentMethod}</div>
                    </>
                  )}
                </div>
                <div className="text-right ml-4">
                  <div className="text-lg font-bold">
                    {(activeTab==='일지'?i.totalFare:activeTab==='주유'?i.amount:i.total||parseFloat(i.amount||0))?.toLocaleString()}원
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4 shadow-lg">
        {activeTab==='일지' && stats && (
          <div className="text-sm space-y-1">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">운행 {stats.total.count}건</span>
              <button onClick={() => {setEditing(null);setForm({});setShowForm(true);}}
                className="w-12 h-12 bg-gray-800 text-white rounded-full shadow-lg flex items-center justify-center z-30">
                <Plus size={24}/>
              </button>
              <span className="font-bold">{stats.total.amount.toLocaleString()}원</span>
            </div>
            <div className="flex justify-between text-blue-600">
              <span>수금 {stats.collected.count}건</span>
              <span className="font-medium">{stats.collected.amount.toLocaleString()}원</span>
            </div>
            <div className="flex justify-between text-red-600">
              <span>미수금 {stats.uncollected.count}건</span>
              <span className="font-medium">{stats.uncollected.amount.toLocaleString()}원</span>
            </div>
            <div className="border-t pt-2 mt-2">
              <div className="flex justify-between">
                <span className="text-gray-600">공급가</span>
                <span className="font-bold">{stats.supply.toLocaleString()}원</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">부가세</span>
                <span className="text-gray-700">{stats.vat.toLocaleString()}원</span>
              </div>
            </div>
          </div>
        )}
        
        {activeTab==='주유' && stats && (
          <div className="text-sm space-y-1">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">평균연비</span>
              <button onClick={() => {setEditing(null);setForm({});setShowForm(true);}}
                className="w-12 h-12 bg-gray-800 text-white rounded-full shadow-lg flex items-center justify-center z-30">
                <Plus size={24}/>
              </button>
              <span className="font-bold">{(filt.reduce((s,f)=>s+parseFloat(f.distance||0),0)/filt.reduce((s,f)=>s+parseFloat(f.liters||0),0)||0).toFixed(2)} km/ℓ</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">보조금 {filt.length}건</span>
              <span className="font-bold text-blue-600">{stats.subsidy.toLocaleString()}원</span>
            </div>
            <div className="flex justify-between text-base mt-2 pt-2 border-t">
              <span className="font-medium">총 {filt.length}건</span>
              <span className="font-bold">{stats.total.toLocaleString()}원</span>
            </div>
          </div>
        )}

        {activeTab==='정비' && stats && (
          <div className="text-sm space-y-1">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">부품비</span>
              <button onClick={() => {setEditing(null);setForm({});setShowForm(true);}}
                className="w-12 h-12 bg-gray-800 text-white rounded-full shadow-lg flex items-center justify-center z-30">
                <Plus size={24}/>
              </button>
              <span className="font-medium">{stats.parts.toLocaleString()}원</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">작업비</span>
              <span className="font-medium">{stats.labor.toLocaleString()}원</span>
            </div>
            <div className="flex justify-between text-base mt-2 pt-2 border-t">
              <span className="font-medium">총 {filt.length}건</span>
              <span className="font-bold">{stats.total.toLocaleString()}원</span>
            </div>
          </div>
        )}

        {activeTab==='지출' && stats && (
          <div className="text-sm">
            <div className="flex justify-between items-center">
              <span className="font-medium">합계 {filt.length}건</span>
              <button onClick={() => {setEditing(null);setForm({});setShowForm(true);}}
                className="w-12 h-12 bg-gray-800 text-white rounded-full shadow-lg flex items-center justify-center z-30">
                <Plus size={24}/>
              </button>
              <span className="font-bold text-lg text-red-600">{stats.total.toLocaleString()}원</span>
            </div>
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 overflow-y-auto">
          <div className="min-h-screen flex items-center justify-center p-4">
            <div className="bg-white rounded-lg w-full max-w-md my-8">
              <div className="bg-white border-b p-4 flex justify-between items-center sticky top-0">
                <button onClick={() => {setShowForm(false);setEditing(null);setForm({});}}><X size={24}/></button>
                <h2 className="text-lg font-bold">{activeTab}내역</h2>
                <button onClick={save}><Check size={24}/></button>
              </div>

              <div className="p-4 space-y-3">
                {activeTab==='일지' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">상차날짜 *</label>
                        <input type="date" value={form.loadDate||''} onChange={e=>setForm({...form,loadDate:e.target.value})}
                          className="w-full px-3 py-2 border rounded text-sm"/>
                      </div>
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">상차지</label>
                        <input value={form.loadLocation||''} onChange={e=>setForm({...form,loadLocation:e.target.value})}
                          className="w-full px-3 py-2 border rounded text-sm"/>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">하차날짜 *</label>
                        <input type="date" value={form.unloadDate||''} onChange={e=>setForm({...form,unloadDate:e.target.value})}
                          className="w-full px-3 py-2 border rounded text-sm"/>
                      </div>
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">하차지</label>
                        <input value={form.unloadLocation||''} onChange={e=>setForm({...form,unloadLocation:e.target.value})}
                          className="w-full px-3 py-2 border rounded text-sm"/>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">운송품목</label>
                      <input value={form.product||''} onChange={e=>setForm({...form,product:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>

                    <div className="bg-gray-50 p-3 rounded space-y-2">
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">운반비 *</label>
                        <input type="number" value={form.fare||''} onChange={e=>setForm({...form,fare:e.target.value})}
                          className="w-full px-3 py-2 border rounded text-sm bg-white"/>
                      </div>

                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">계산서 발행날짜 *</label>
                        <input type="date" value={form.invoiceDate||''} onChange={e=>setForm({...form,invoiceDate:e.target.value})}
                          className="w-full px-3 py-2 border rounded text-sm bg-white"/>
                      </div>

                      <div className="grid grid-cols-5 gap-1">
                        {['전자','일반','카드','현금','제외'].map(t=>(
                          <button type="button" key={t} onClick={()=>setForm({...form,vatType:t})}
                            className={`py-2 rounded text-xs font-medium ${form.vatType===t?'bg-red-500 text-white':'bg-gray-200 text-gray-700'}`}>
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">메모</label>
                      <input value={form.memo||''} onChange={e=>setForm({...form,memo:e.target.value})}
                        placeholder="첫 메모"
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>

                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">수금날짜</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={()=>setForm({...form,collected:true})}
                          className={`py-3 rounded font-medium ${form.collected===true?'bg-blue-500 text-white':'bg-gray-200 text-gray-700'}`}>
                          수금완료
                        </button>
                        <button type="button" onClick={()=>setForm({...form,collected:false})}
                          className={`py-3 rounded font-medium ${form.collected===false?'bg-red-500 text-white':'bg-gray-200 text-gray-700'}`}>
                          미수금
                        </button>
                      </div>
                    </div>

                    <div className="border-t pt-3">
                      <label className="text-xs text-gray-600 mb-2 block">회주 정보</label>
                      <input placeholder="사업자등록번호" value={form.businessNumber||''} onChange={e=>setForm({...form,businessNumber:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm mb-2"/>
                      
                      <div className="grid grid-cols-2 gap-2 mb-2">
                        <input placeholder="상호" value={form.businessName||''} onChange={e=>setForm({...form,businessName:e.target.value})}
                          className="w-full px-3 py-2 border rounded text-sm"/>
                        <input placeholder="성명" value={form.ownerName||''} onChange={e=>setForm({...form,ownerName:e.target.value})}
                          className="w-full px-3 py-2 border rounded text-sm"/>
                      </div>

                      <input placeholder="연락처1" value={form.contact||''} onChange={e=>setForm({...form,contact:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm mb-2"/>
                      
                      <input placeholder="연락처2" value={form.contact2||''} onChange={e=>setForm({...form,contact2:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>

                    {editing && (
                      <button type="button" onClick={()=>del(editing?.id)}
                        className="w-full py-3 bg-red-500 text-white rounded flex items-center justify-center gap-2 font-medium">
                        <Trash2 size={18}/> 삭제
                      </button>
                    )}
                  </>
                )}

                {activeTab==='주유' && (
                  <>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">주유날짜</label>
                      <input type="date" value={form.date||''} onChange={e=>setForm({...form,date:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">주유소명</label>
                      <input value={form.station||''} onChange={e=>setForm({...form,station:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">주유금액 *</label>
                      <input type="number" value={form.amount||''} onChange={e=>setForm({...form,amount:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">유가보조금 *</label>
                      <input type="number" value={form.subsidy||''} onChange={e=>setForm({...form,subsidy:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">주유량(ℓ)</label>
                      <input type="number" value={form.liters||''} onChange={e=>setForm({...form,liters:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">누적거리(km)</label>
                      <input type="number" value={form.distance||''} onChange={e=>setForm({...form,distance:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">메모</label>
                      <input value={form.memo||''} onChange={e=>setForm({...form,memo:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    {editing && (
                      <button type="button" onClick={()=>del(editing?.id)}
                        className="w-full py-3 bg-red-500 text-white rounded flex items-center justify-center gap-2 font-medium">
                        <Trash2 size={18}/> 삭제
                      </button>
                    )}
                  </>
                )}

                {activeTab==='정비' && (
                  <>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">정비날짜 *</label>
                      <input type="date" value={form.date||''} onChange={e=>setForm({...form,date:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">누적거리(km)</label>
                      <input type="number" value={form.mileage||''} onChange={e=>setForm({...form,mileage:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">정비소</label>
                      <input value={form.shop||''} onChange={e=>setForm({...form,shop:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">정비내용</label>
                      <input value={form.content||''} onChange={e=>setForm({...form,content:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>

                    <div className="bg-gray-50 p-3 rounded space-y-2">
                      <label className="text-xs text-gray-600 block">부품비 *</label>
                      <input type="number" value={form.parts||''} onChange={e=>setForm({...form,parts:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm bg-white"/>
                      <div className="grid grid-cols-3 gap-2">
                        {['카드','현금','계산서'].map(t=>(
                          <button type="button" key={t} onClick={()=>setForm({...form,partsPayment:t})}
                            className={`py-2 rounded text-xs font-medium ${form.partsPayment===t?'bg-red-500 text-white':'bg-gray-200 text-gray-700'}`}>
                            {t}
                          </button>
                        ))}
                      </div>
                      <button type="button" onClick={()=>setForm({...form,partsVAT:!form.partsVAT})}
                        className={`w-full py-2 rounded text-sm font-medium ${form.partsVAT?'bg-blue-500 text-white':'bg-gray-200 text-gray-700'}`}>
                        부가세 포함
                      </button>
                    </div>

                    <div className="bg-gray-50 p-3 rounded space-y-2">
                      <label className="text-xs text-gray-600 block">작업비 *</label>
                      <input type="number" value={form.labor||''} onChange={e=>setForm({...form,labor:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm bg-white"/>
                      <div className="grid grid-cols-3 gap-2">
                        {['카드','현금','계산서'].map(t=>(
                          <button type="button" key={t} onClick={()=>setForm({...form,laborPayment:t})}
                            className={`py-2 rounded text-xs font-medium ${form.laborPayment===t?'bg-red-500 text-white':'bg-gray-200 text-gray-700'}`}>
                            {t}
                          </button>
                        ))}
                      </div>
                      <button type="button" onClick={()=>setForm({...form,laborVAT:!form.laborVAT})}
                        className={`w-full py-2 rounded text-sm font-medium ${form.laborVAT?'bg-blue-500 text-white':'bg-gray-200 text-gray-700'}`}>
                        부가세 없음
                      </button>
                    </div>

                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">메모</label>
                      <input value={form.memo||''} onChange={e=>setForm({...form,memo:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>

                    {editing && (
                      <button type="button" onClick={()=>del(editing?.id)}
                        className="w-full py-3 bg-red-500 text-white rounded flex items-center justify-center gap-2 font-medium">
                        <Trash2 size={18}/> 삭제
                      </button>
                    )}
                  </>
                )}

                {activeTab==='지출' && (
                  <>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">거래날짜 *</label>
                      <input type="date" value={form.date||''} onChange={e=>setForm({...form,date:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">거래처</label>
                      <input value={form.store||''} onChange={e=>setForm({...form,store:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">거래내용</label>
                      <input value={form.content||''} onChange={e=>setForm({...form,content:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>

                    <div className="bg-gray-50 p-3 rounded space-y-2">
                      <label className="text-xs text-gray-600 block">소모품비</label>
                      <div className="relative">
                        <button type="button" onClick={()=>setShowCat(!showCat)}
                          className="w-full px-3 py-2 border rounded bg-white text-left flex items-center justify-between text-sm">
                          <span>{form.category||'소모품비'}</span>
                          <ChevronDown size={16}/>
                        </button>
                        {showCat && (
                          <div className="absolute top-full left-0 right-0 bg-white border rounded shadow-lg mt-1 max-h-48 overflow-y-auto z-20">
                            {cats.map(c=>(
                              <button type="button" key={c} onClick={()=>{setForm({...form,category:c});setShowCat(false);}}
                                className="w-full px-3 py-2 text-left hover:bg-gray-100 text-sm">
                                {c}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <label className="text-xs text-gray-600 block">금액 *</label>
                      <input type="number" value={form.amount||''} onChange={e=>setForm({...form,amount:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm bg-white"/>

                      <div className="grid grid-cols-3 gap-2">
                        {['카드','현금','계산서'].map(t=>(
                          <button type="button" key={t} onClick={()=>setForm({...form,paymentMethod:t})}
                            className={`py-2 rounded text-xs font-medium ${form.paymentMethod===t?'bg-red-500 text-white':'bg-gray-200 text-gray-700'}`}>
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-gray-600 mb-1 block">메모</label>
                      <input value={form.memo||''} onChange={e=>setForm({...form,memo:e.target.value})}
                        className="w-full px-3 py-2 border rounded text-sm"/>
                    </div>

                    {editing && (
                      <button type="button" onClick={()=>del(editing?.id)}
                        className="w-full py-3 bg-red-500 text-white rounded flex items-center justify-center gap-2 font-medium">
                        <Trash2 size={18}/> 삭제
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
