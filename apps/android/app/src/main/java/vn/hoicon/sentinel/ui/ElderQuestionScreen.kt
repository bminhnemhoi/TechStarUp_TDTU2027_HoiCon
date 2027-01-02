package vn.hoicon.sentinel.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.data.remote.ElderQuestion
import vn.hoicon.sentinel.pause.directPrompt
import vn.hoicon.sentinel.ui.sp.Sp
import vn.hoicon.sentinel.ui.sp.SpAiLine
import vn.hoicon.sentinel.ui.sp.SpBody
import vn.hoicon.sentinel.ui.sp.SpButton
import vn.hoicon.sentinel.ui.sp.SpH1
import vn.hoicon.sentinel.ui.sp.SpIcon
import vn.hoicon.sentinel.ui.sp.SpKind
import vn.hoicon.sentinel.ui.sp.SpListenMini
import vn.hoicon.sentinel.ui.sp.SpScreen
import vn.hoicon.sentinel.ui.sp.SpSignTile
import vn.hoicon.sentinel.ui.sp.SpUrgent
import vn.hoicon.sentinel.ui.sp.spRoomForArt
import vn.hoicon.sentinel.ui.theme.HoiConTheme
import vn.hoicon.sentinel.ui.theme.HoiConTokens

/** The answers E8 draws: [main] are the two solid buttons (at most two main actions per screen, CLAUDE.md rule 15), [quiet] the text button. */
class ElderAnswerLayout(val main: List<String>, val quiet: String?)

/** "yes" and "no" are the main buttons, "unsure" the quiet one; only what the screen knows how to draw is shown, in that fixed order whatever order the server sent. */
fun elderAnswerLayout(answers: List<String>): ElderAnswerLayout = ElderAnswerLayout(
    main = listOf("yes", "no").filter { it in answers },
    quiet = "unsure".takeIf { it in answers },
)

/**
 * Màn hình E8: Câu hỏi nhanh cho người cao tuổi (spec 024, US-05, ADR-009).
 * - Chữ ≥ 20sp, tương phản ≥ 7:1.
 * - Cùng kiểu với "Trợ lý cuộc gọi": "Có", "Không" và nút phụ "Không rõ", mọi vùng chạm ≥ 64dp; nút loa nghe lại.
 * - Câu công khai AI nằm ở đầu chính câu hỏi (máy chủ thêm, có test hợp đồng) nên TTS cũng đọc nó; nhãn diễn tập riêng.
 * - Tự đóng khi hết hạn, không đếm ngược trên màn hình; nghe lại bằng TTS offline.
 */
@Composable
fun ElderQuestionScreen(
    question: ElderQuestion,
    onAnswerSelected: (String) -> Unit,
    onTimeout: () -> Unit,
    onSpeakRequested: (String) -> Unit,
    modifier: Modifier = Modifier,
    initialRemainingSeconds: Int = 60,
) {
    val layout = remember(question.answers) { elderAnswerLayout(question.answers) }
    LaunchedEffect(question.incidentId, question.questionId) {
        delay(initialRemainingSeconds.coerceAtLeast(0) * 1_000L)
        onTimeout()
    }

    val prompt = directPrompt(question.text)
    LaunchedEffect(key1 = prompt) {
        onSpeakRequested(prompt)
    }

    SpUrgent {
        SpScreen(
            modifier = modifier,
            background = if (question.isDrill) SolidColor(HoiConTokens.Colors.DrillBg) else Brush.verticalGradient(listOf(Sp.Bg, Sp.Bg2)),
            top = {
                Column {
                    if (question.isDrill) DrillBanner()
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        SpAiLine(stringResource(R.string.sp_ai), Modifier.weight(1f))
                        SpListenMini({ onSpeakRequested(prompt) })
                    }
                }
            },
            // Pinned: at 200% text the question scrolls, the answers never leave the screen.
            dock = {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    if ("yes" in layout.main) SpButton(stringResource(R.string.elder_yes), { onAnswerSelected("yes") }, Modifier.weight(1f), kind = SpKind.Warn, icon = SpIcon.Warn)
                    if ("no" in layout.main) SpButton(stringResource(R.string.elder_no), { onAnswerSelected("no") }, Modifier.weight(1f), kind = SpKind.Alt)
                }
                if (layout.quiet != null) SpButton(stringResource(R.string.elder_unsure), { onAnswerSelected("unsure") }, kind = SpKind.Plain)
            },
        ) {
            SpH1(prompt, Modifier.semantics { heading() })
            // The tiles picture this one question; the server may ask others.
            if (question.questionId == "q_asked_transfer" && spRoomForArt()) {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    SpSignTile(SpIcon.Coin, stringResource(R.string.sp_assist_money), Modifier.weight(1f))
                    SpSignTile(SpIcon.Key, stringResource(R.string.sp_assist_otp), Modifier.weight(1f))
                }
            }
            SpBody(stringResource(R.string.elder_skip))
        }
    }
}

@Preview(locale = "vi", showBackground = true)
@Preview(locale = "vi", fontScale = 2f, showBackground = true)
@Composable
private fun DrillQuestionPreview(): Unit {
    HoiConTheme {
        ElderQuestionScreen(
            question = ElderQuestion("preview", "drill", "Người gọi có yêu cầu chuyển tiền không?", true,
                listOf("yes", "no", "unsure"), ""),
            onAnswerSelected = {}, onTimeout = {}, onSpeakRequested = {},
        )
    }
}
