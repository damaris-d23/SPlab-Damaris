package ro.damaris.menubuilder.models;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import ro.damaris.menubuilder.strategies.FormatStrategy;

@Getter
@Setter
@NoArgsConstructor
public class FlavorNote extends BaseElement {

    private String text;
    private FormatStrategy formatStrategy;

    public FlavorNote(String text) {
        this.text = text;
    }

    public FlavorNote(String text, FormatStrategy formatStrategy) {
        this.text = text;
        this.formatStrategy = formatStrategy;
    }

    public String getFormattedText() {
        if (formatStrategy != null) {
            return formatStrategy.format(text);
        }
        return text;
    }

    @Override
    public void print(String indent) {
        System.out.println(indent + "FlavorNote: " + getFormattedText());
    }
}
