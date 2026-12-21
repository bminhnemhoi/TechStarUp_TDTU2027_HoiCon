import { AskScreen } from "@/components/sp/app/ask-screen";

// Phím tắt iPhone mở `/app#t=<chữ>&c=shortcut` (spec 060 mục 4). Phần sau dấu # không nằm trong request nào; đoạn này chạy
// ngay khi trang tới, trước cả React: lấy chữ ra rồi xóa khỏi thanh địa chỉ và lịch sử trình duyệt.
const TAKE_HASH = `(function(){var kept=null;function take(){
var m=/^#t=([^&]*)(?:&c=(\\w+))?/.exec(location.hash);if(!m)return null;
history.replaceState(history.state,"",location.pathname+location.search);
var t=m[1];try{t=decodeURIComponent(t)}catch(e){t=t.replace(/%[0-9a-f]{2}/gi," ")}
return{text:t,channel:m[2]||""}}
kept=take();window.__spTake=function(){var k=kept||take();kept=null;return k}})()`;

export default function Page() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: TAKE_HASH }} />
      <AskScreen />
    </>
  );
}
