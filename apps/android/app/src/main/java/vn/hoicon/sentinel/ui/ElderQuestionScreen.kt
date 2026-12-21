package vn.hoicon.sentinel.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.TextButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.data.remote.ElderQuestion
import vn.hoicon.sentinel.pause.directPrompt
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
 * - Chữ ≥ 20sp, tương phản ≥ 7:1 (chữ trắng chỉ trên BrandOrangeText/BrandNavy — trắng trên BrandOrange chỉ ~4,5:1).
 * - Hai nút đặc ("Có", "Không") và một nút chữ phụ ("Không rõ"), mọi vùng chạm ≥ 64dp; "Nghe lại" nằm trong nội dung.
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

    Surface(
        modifier = modifier
            .fillMaxSize()
            .safeDrawingPadding(),
        color = if (question.isDrill) HoiConTokens.Colors.DrillBg else HoiConTokens.Colors.SurfaceBase,
    ) {
        // Câu hỏi cuộn được; 3 nút trả lời luôn ghim ở đáy (cỡ chữ 200% không đẩy nút ra khỏi màn hình).
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(20.dp),
        ) {
            if (question.isDrill) DrillBanner()
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .verticalScroll(rememberScrollState()),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                // Nhãn diễn tập (Luật 8)
                // Nội dung câu hỏi E8
                Text(text = stringResource(R.string.lookup_ai), style = MaterialTheme.typography.bodyMedium)
                Text(
                    text = prompt,
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                    color = HoiConTokens.Colors.TextPrimary,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .semantics { heading() },
                )

                Spacer(modifier = Modifier.height(16.dp))

                // Nút nghe lại câu hỏi bằng giọng đọc TTS
                val press = rememberPressSource()
                OutlinedButton(
                    interactionSource = press,
                    onClick = { onSpeakRequested(prompt) },
                    modifier = Modifier.pressMotion(press).heightIn(min = HoiConTokens.Size.TouchMinDp.dp),
                    shape = RoundedCornerShape(HoiConTokens.Size.RadiusButtonDp.dp),
                    border = BorderStroke(2.dp, HoiConTokens.Colors.BrandNavy),
                ) {
                    Text(
                        text = stringResource(R.string.onboarding_listen_again),
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = HoiConTokens.Colors.BrandNavy,
                    )
                }

                Spacer(modifier = Modifier.height(12.dp))

                Text(
                    text = stringResource(R.string.elder_skip),
                    style = MaterialTheme.typography.bodyMedium,
                    color = HoiConTokens.Colors.TextPrimary,
                )
            }

            // Hai nút đặc lớn (Có, Không) + nút chữ phụ (Không rõ)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 16.dp),
                verticalArrangement = Arrangement.spacedBy(20.dp), // trembling hands: a neighbour is not 12 dp away
            ) {
                // Nút CÓ
                val yesPress = rememberPressSource()
                if ("yes" in layout.main) Button(
                    interactionSource = yesPress,
                    onClick = { onAnswerSelected("yes") },
                    modifier = Modifier.pressMotion(yesPress)
                        .fillMaxWidth()
                        .heightIn(min = 68.dp),
                    shape = RoundedCornerShape(HoiConTokens.Size.RadiusButtonDp.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (question.isDrill) HoiConTokens.Colors.DrillFg else HoiConTokens.Colors.BrandOrangeText,
                        contentColor = HoiConTokens.Colors.TextOnPrimary,
                    ),
                ) {
                    Text(
                        text = stringResource(R.string.elder_yes),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                    )
                }

                // Nút KHÔNG
                val noPress = rememberPressSource()
                if ("no" in layout.main) Button(
                    interactionSource = noPress,
                    onClick = { onAnswerSelected("no") },
                    modifier = Modifier.pressMotion(noPress)
                        .fillMaxWidth()
                        .heightIn(min = 68.dp),
                    shape = RoundedCornerShape(HoiConTokens.Size.RadiusButtonDp.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (question.isDrill) HoiConTokens.Colors.DrillFg else HoiConTokens.Colors.BrandNavy,
                        contentColor = HoiConTokens.Colors.TextOnPrimary,
                    ),
                ) {
                    Text(
                        text = stringResource(R.string.elder_no),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                    )
                }

                // Nút KHÔNG RÕ: nút chữ phụ (không viền đặc, không nền) — luật 15: tối đa 2 hành động chính mỗi màn.
                if (layout.quiet != null) {
                    val press = rememberPressSource()
                    TextButton(
                        interactionSource = press,
                        onClick = { onAnswerSelected("unsure") },
                        modifier = Modifier.pressMotion(press)
                            .fillMaxWidth()
                            .heightIn(min = HoiConTokens.Size.TouchMinDp.dp),
                        colors = ButtonDefaults.textButtonColors(contentColor = if (question.isDrill) HoiConTokens.Colors.DrillFg else HoiConTokens.Colors.BrandNavy),
                    ) {
                        Text(
                            text = stringResource(R.string.elder_unsure),
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold,
                            textDecoration = TextDecoration.Underline,
                        )
                    }
                }
            }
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
